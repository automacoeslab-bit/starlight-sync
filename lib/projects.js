const fs = require('fs')
const path = require('path')
const { v4: uuidv4 } = require('uuid')

const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, '../data/projects.json')

function load() {
  if (!fs.existsSync(DATA_FILE)) return []
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
  } catch {
    return []
  }
}

function save(projects) {
  const dir = path.dirname(DATA_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(DATA_FILE, JSON.stringify(projects, null, 2))
}

function listProjects(ownerId) {
  return load().filter(p => p.owner_id === ownerId)
}

function getProject(id) {
  return load().find(p => p.id === id) || null
}

function createProject(ownerId, fields) {
  const projects = load()
  const project = {
    id: uuidv4(),
    owner_id: ownerId,
    nome: fields.nome,
    github_repo: fields.github_repo,
    github_branch: fields.github_branch || 'main',
    docs_subdir: fields.docs_subdir || '',
    vercel_project_id: null,
    vercel_url: null,
    criado_em: new Date().toISOString(),
    ultimo_build: null,
    ultimo_status: 'never'
  }
  projects.push(project)
  save(projects)
  return project
}

function updateProject(id, fields) {
  const projects = load()
  const idx = projects.findIndex(p => p.id === id)
  if (idx === -1) return null
  Object.assign(projects[idx], fields)
  save(projects)
  return projects[idx]
}

function deleteProject(id) {
  const projects = load()
  const idx = projects.findIndex(p => p.id === id)
  if (idx === -1) return false
  projects.splice(idx, 1)
  save(projects)
  return true
}

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject }
