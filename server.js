require('dotenv').config()
const express = require('express')
const http = require('http')
const path = require('path')
const { WebSocketServer } = require('ws')

const { setupAuth, requireAuth } = require('./lib/auth')
const { listProjects, getProject, createProject, updateProject, deleteProject } = require('./lib/projects')
const { build, isLocked } = require('./lib/builder')

const app = express()
const server = http.createServer(app)
const wss = new WebSocketServer({ server })

app.use(express.json())
app.use(express.static(path.join(__dirname, 'panel/public')))

setupAuth(app)

function broadcast(data) {
  const msg = JSON.stringify(data)
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(msg)
  })
}

app.get('/api/projects', requireAuth, (req, res) => {
  res.json(listProjects(req.user.id))
})

app.post('/api/projects', requireAuth, (req, res) => {
  const { nome, github_repo, github_branch, docs_subdir } = req.body
  if (!nome || !github_repo) return res.status(400).json({ error: 'nome e github_repo são obrigatórios' })
  const project = createProject(req.user.id, { nome, github_repo, github_branch, docs_subdir })
  broadcast({ type: 'projects-changed' })
  res.status(201).json(project)
})

app.put('/api/projects/:id', requireAuth, (req, res) => {
  const project = getProject(req.params.id)
  if (!project) return res.status(404).json({ error: 'Projeto não encontrado' })
  if (project.owner_id !== req.user.id) return res.status(403).json({ error: 'Sem permissão' })
  const { nome, github_repo, github_branch, docs_subdir } = req.body
  const updated = updateProject(req.params.id, { nome, github_repo, github_branch, docs_subdir })
  broadcast({ type: 'projects-changed' })
  res.json(updated)
})

app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const project = getProject(req.params.id)
  if (!project) return res.status(404).json({ error: 'Projeto não encontrado' })
  if (project.owner_id !== req.user.id) return res.status(403).json({ error: 'Sem permissão' })
  deleteProject(req.params.id)
  broadcast({ type: 'projects-changed' })
  res.json({ ok: true })
})

app.post('/api/projects/:id/build', requireAuth, (req, res) => {
  const project = getProject(req.params.id)
  if (!project) return res.status(404).json({ error: 'Projeto não encontrado' })
  if (project.owner_id !== req.user.id) return res.status(403).json({ error: 'Sem permissão' })
  if (isLocked()) return res.status(409).json({ error: 'Um build já está em andamento' })

  res.json({ ok: true })
  build(project, broadcast)
})

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    autenticado: !!req.user,
    buildAtivo: isLocked()
  })
})

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'panel/public/index.html'))
})

const PORT = process.env.PORT || 3333
server.listen(PORT, () => {
  console.log(`starlight-sync em http://localhost:${PORT}`)
})
