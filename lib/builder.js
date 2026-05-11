const path = require('path')
const os = require('os')
const fs = require('fs')
const fse = require('fs-extra')
const crypto = require('crypto')
const { spawn } = require('child_process')
const simpleGit = require('simple-git')
const { updateProject } = require('./projects')

const TEMPLATE_DIR = path.join(__dirname, '../starlight-template')
const TEMPLATE_CONFIG = path.join(TEMPLATE_DIR, 'astro.config.template.mjs')
const ACTIVE_CONFIG = path.join(TEMPLATE_DIR, 'astro.config.mjs')
const TEMPLATE_DOCS = path.join(TEMPLATE_DIR, 'src', 'content', 'docs')
const LOCK_FILE = path.join(__dirname, '../data/build.lock')

function toVercelSlug(id) {
  return id.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 52)
}

function getRepoBuildDir(projectId) {
  return path.join(os.tmpdir(), 'starlight-builds', projectId, 'repo')
}

function getBuildOutDir(projectId) {
  return path.join(os.tmpdir(), 'starlight-builds', projectId, 'dist')
}

function isLocked() {
  return fs.existsSync(LOCK_FILE)
}

function lock() {
  fse.ensureDirSync(path.dirname(LOCK_FILE))
  fs.writeFileSync(LOCK_FILE, String(Date.now()))
}

function unlock() {
  if (fs.existsSync(LOCK_FILE)) fs.unlinkSync(LOCK_FILE)
}

async function cloneOrPull(repo, branch, token, targetDir) {
  const url = token
    ? `https://oauth2:${token}@github.com/${repo}.git`
    : `https://github.com/${repo}.git`

  if (fs.existsSync(path.join(targetDir, '.git'))) {
    await simpleGit(targetDir).checkout(branch).pull()
  } else {
    await fse.ensureDir(targetDir)
    await simpleGit().clone(url, targetDir, ['--branch', branch, '--depth', '1'])
  }
}

async function prepareTemplate(docsSourceDir, projectTitle) {
  const configTemplate = fs.readFileSync(TEMPLATE_CONFIG, 'utf8')
  fs.writeFileSync(ACTIVE_CONFIG, configTemplate.replace('__PROJECT_TITLE__', projectTitle))
  await fse.emptyDir(TEMPLATE_DOCS)
  await fse.copy(docsSourceDir, TEMPLATE_DOCS, {
    filter: src => path.extname(src) === '.md' || fs.statSync(src).isDirectory()
  })
}

function runAstroBuild(outDir, emit) {
  return new Promise((resolve, reject) => {
    const proc = spawn('npx', ['astro', 'build', '--outDir', outDir], {
      cwd: TEMPLATE_DIR,
      shell: true
    })
    proc.stdout.on('data', d => { const t = d.toString().trim(); if (t) emit({ type: 'log', level: 'info', text: t }) })
    proc.stderr.on('data', d => { const t = d.toString().trim(); if (t) emit({ type: 'log', level: 'warn', text: t }) })
    proc.on('close', code => {
      if (code === 0) resolve()
      else reject(new Error(`astro build saiu com código ${code}`))
    })
  })
}

async function deployToVercel(distDir, projectSlug, token, emit) {
  emit({ type: 'log', level: 'info', text: 'Preparando deploy no Vercel...' })

  const files = []
  function collectFiles(dir, base = '') {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry)
      const rel = base ? `${base}/${entry}` : entry
      if (fs.statSync(full).isDirectory()) {
        collectFiles(full, rel)
      } else {
        const content = fs.readFileSync(full)
        const sha = crypto.createHash('sha1').update(content).digest('hex')
        files.push({ file: rel, sha, size: content.length, content })
      }
    }
  }
  collectFiles(distDir)

  for (const f of files) {
    const res = await fetch('https://api.vercel.com/v2/files', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/octet-stream',
        'x-vercel-digest': f.sha,
        'Content-Length': String(f.size)
      },
      body: f.content
    })
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`Falha ao enviar arquivo ${f.file}: HTTP ${res.status}`)
    }
  }

  emit({ type: 'log', level: 'info', text: `${files.length} arquivos enviados. Criando deployment...` })

  const payload = {
    name: projectSlug,
    files: files.map(f => ({ file: f.file, sha: f.sha, size: f.size })),
    target: 'production',
    projectSettings: { framework: null }
  }

  const res = await fetch('https://api.vercel.com/v13/deployments', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  })

  const data = await res.json()
  if (!res.ok) throw new Error(`Vercel retornou erro: ${JSON.stringify(data)}`)

  const url = `https://${projectSlug}.vercel.app`
  emit({ type: 'log', level: 'success', text: `Deploy concluído: ${url}` })
  return { url, vercelId: data.id }
}

async function build(project, broadcast) {
  if (isLocked()) throw new Error('Um build já está em andamento')

  const emit = (data) => broadcast(data)
  const repoDir = getRepoBuildDir(project.id)
  const outDir = getBuildOutDir(project.id)
  const slug = toVercelSlug(project.id)

  lock()
  broadcast({ type: 'build-start', projectId: project.id })
  updateProject(project.id, { ultimo_status: 'building' })

  try {
    emit({ type: 'log', level: 'info', text: `Clonando ${project.github_repo} (${project.github_branch})...` })
    await cloneOrPull(project.github_repo, project.github_branch, process.env.GITHUB_TOKEN, repoDir)

    const docsSource = project.docs_subdir
      ? path.join(repoDir, project.docs_subdir)
      : repoDir

    emit({ type: 'log', level: 'info', text: 'Preparando template Starlight...' })
    await prepareTemplate(docsSource, project.nome)

    emit({ type: 'log', level: 'info', text: 'Rodando astro build...' })
    await fse.ensureDir(outDir)
    await runAstroBuild(outDir, emit)

    const { url } = await deployToVercel(outDir, slug, process.env.VERCEL_TOKEN, emit)

    updateProject(project.id, {
      ultimo_status: 'success',
      ultimo_build: new Date().toISOString(),
      vercel_url: url
    })

    broadcast({ type: 'build-end', projectId: project.id, status: 'success', url })
  } catch (err) {
    emit({ type: 'log', level: 'error', text: `Erro: ${err.message}` })
    updateProject(project.id, { ultimo_status: 'failed', ultimo_build: new Date().toISOString() })
    broadcast({ type: 'build-end', projectId: project.id, status: 'failed' })
  } finally {
    await fse.remove(path.join(os.tmpdir(), 'starlight-builds', project.id))
    await fse.emptyDir(TEMPLATE_DOCS)
    if (fs.existsSync(ACTIVE_CONFIG)) fs.unlinkSync(ACTIVE_CONFIG)
    unlock()
  }
}

module.exports = { build, isLocked, toVercelSlug, getRepoBuildDir, getBuildOutDir }
