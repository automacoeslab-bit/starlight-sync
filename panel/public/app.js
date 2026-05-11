const ws = new WebSocket(`ws://${location.host}`)
let user = null
let projects = []

ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data)
  if (msg.type === 'log') appendLog(msg.level, msg.text)
  if (msg.type === 'build-start') updateCardStatus(msg.projectId, 'building')
  if (msg.type === 'build-end') {
    updateCardStatus(msg.projectId, msg.status, msg.url)
    if (msg.status === 'success') appendLog('success', `Build concluído: ${msg.url}`)
  }
  if (msg.type === 'projects-changed') loadProjects()
})

function appendLog(level, text) {
  const panel = document.getElementById('log-panel')
  const line = document.createElement('div')
  line.className = `log-line log-${level}`
  line.textContent = `[${new Date().toLocaleTimeString()}] ${text}`
  panel.appendChild(line)
  panel.scrollTop = panel.scrollHeight
}

async function init() {
  const res = await fetch('/auth/me')
  user = await res.json()
  if (user) showMain()
  else showLogin()
}

function showLogin() {
  document.getElementById('screen-login').classList.remove('hidden')
  document.getElementById('screen-main').classList.add('hidden')
}

function showMain() {
  document.getElementById('screen-login').classList.add('hidden')
  document.getElementById('screen-main').classList.remove('hidden')
  document.getElementById('user-name').textContent = user.nome
  if (user.avatar) document.getElementById('user-avatar').src = user.avatar
  loadProjects()
}

async function loadProjects() {
  const res = await fetch('/api/projects')
  projects = await res.json()
  renderProjects()
}

function renderProjects() {
  const grid = document.getElementById('projects-grid')
  if (projects.length === 0) {
    grid.innerHTML = '<div class="empty-state">Nenhum projeto ainda. Crie o primeiro!</div>'
    return
  }
  grid.innerHTML = projects.map(p => `
    <div class="project-card" data-id="${p.id}">
      <div class="card-header">
        <span class="card-nome">${p.nome}</span>
        <span class="card-status status-${p.ultimo_status}">${statusLabel(p.ultimo_status)}</span>
      </div>
      <div class="card-repo">${p.github_repo} @ ${p.github_branch}</div>
      ${p.vercel_url ? `<div class="card-url"><a href="${p.vercel_url}" target="_blank">${p.vercel_url}</a></div>` : ''}
      ${p.ultimo_build ? `<div class="card-date">Último build: ${new Date(p.ultimo_build).toLocaleString('pt-BR')}</div>` : ''}
      <div class="card-actions">
        <button class="btn-primary" onclick="triggerBuild('${p.id}')">&#9654; Build</button>
        <button class="btn-ghost" onclick="openEdit('${p.id}')">Editar</button>
      </div>
    </div>
  `).join('')
}

function statusLabel(s) {
  return { never: 'Nunca buildado', building: 'Buildando...', success: 'Online', failed: 'Falhou' }[s] || s
}

function updateCardStatus(projectId, status, url) {
  const p = projects.find(x => x.id === projectId)
  if (!p) return
  p.ultimo_status = status
  if (url) p.vercel_url = url
  p.ultimo_build = new Date().toISOString()
  renderProjects()
}

async function triggerBuild(id) {
  appendLog('info', 'Iniciando build...')
  const res = await fetch(`/api/projects/${id}/build`, { method: 'POST' })
  if (!res.ok) {
    const err = await res.json()
    appendLog('error', err.error)
  }
}

function openCreate() {
  document.getElementById('modal-title').textContent = 'Novo Projeto'
  document.getElementById('field-id').value = ''
  document.getElementById('field-nome').value = ''
  document.getElementById('field-repo').value = ''
  document.getElementById('field-branch').value = 'main'
  document.getElementById('field-subdir').value = ''
  document.getElementById('btn-modal-delete').classList.add('hidden')
  document.getElementById('modal-overlay').classList.remove('hidden')
}

function openEdit(id) {
  const p = projects.find(x => x.id === id)
  if (!p) return
  document.getElementById('modal-title').textContent = 'Editar Projeto'
  document.getElementById('field-id').value = p.id
  document.getElementById('field-nome').value = p.nome
  document.getElementById('field-repo').value = p.github_repo
  document.getElementById('field-branch').value = p.github_branch
  document.getElementById('field-subdir').value = p.docs_subdir || ''
  document.getElementById('btn-modal-delete').classList.remove('hidden')
  document.getElementById('modal-overlay').classList.remove('hidden')
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden')
}

document.getElementById('form-project').addEventListener('submit', async (e) => {
  e.preventDefault()
  const id = document.getElementById('field-id').value
  const body = {
    nome: document.getElementById('field-nome').value,
    github_repo: document.getElementById('field-repo').value,
    github_branch: document.getElementById('field-branch').value || 'main',
    docs_subdir: document.getElementById('field-subdir').value
  }
  const method = id ? 'PUT' : 'POST'
  const url = id ? `/api/projects/${id}` : '/api/projects'
  await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  closeModal()
})

document.getElementById('btn-modal-delete').addEventListener('click', async () => {
  const id = document.getElementById('field-id').value
  if (!confirm('Excluir projeto? Esta ação não pode ser desfeita.')) return
  await fetch(`/api/projects/${id}`, { method: 'DELETE' })
  closeModal()
})

document.getElementById('btn-novo').addEventListener('click', openCreate)
document.getElementById('btn-modal-cancel').addEventListener('click', closeModal)
document.getElementById('btn-clear-log').addEventListener('click', () => {
  document.getElementById('log-panel').innerHTML = ''
})

document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === document.getElementById('modal-overlay')) closeModal()
})

init()
