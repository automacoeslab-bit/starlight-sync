const path = require('path')
const os = require('os')
const fs = require('fs')

const TEST_FILE = path.join(os.tmpdir(), `starlight-projects-test-${Date.now()}.json`)
process.env.DATA_FILE = TEST_FILE

const {
  listProjects, getProject, createProject, updateProject, deleteProject
} = require('../lib/projects')

beforeEach(() => {
  if (fs.existsSync(TEST_FILE)) fs.unlinkSync(TEST_FILE)
})

afterAll(() => {
  if (fs.existsSync(TEST_FILE)) fs.unlinkSync(TEST_FILE)
})

test('listProjects retorna array vazio quando não há arquivo', () => {
  expect(listProjects('user1')).toEqual([])
})

test('createProject cria projeto com id gerado e status never', () => {
  const p = createProject('user1', {
    nome: 'Meu Docs',
    github_repo: 'lucas/meu-repo',
    github_branch: 'main',
    docs_subdir: ''
  })
  expect(p.id).toBeTruthy()
  expect(p.owner_id).toBe('user1')
  expect(p.nome).toBe('Meu Docs')
  expect(p.ultimo_status).toBe('never')
  expect(p.vercel_url).toBeNull()
})

test('listProjects retorna só projetos do owner', () => {
  createProject('user1', { nome: 'A', github_repo: 'u/a', github_branch: 'main', docs_subdir: '' })
  createProject('user2', { nome: 'B', github_repo: 'u/b', github_branch: 'main', docs_subdir: '' })
  const lista = listProjects('user1')
  expect(lista).toHaveLength(1)
  expect(lista[0].nome).toBe('A')
})

test('getProject retorna null para id inexistente', () => {
  expect(getProject('id-falso')).toBeNull()
})

test('getProject retorna projeto pelo id', () => {
  const p = createProject('user1', { nome: 'X', github_repo: 'u/x', github_branch: 'main', docs_subdir: '' })
  expect(getProject(p.id).nome).toBe('X')
})

test('updateProject atualiza campos', () => {
  const p = createProject('user1', { nome: 'Antigo', github_repo: 'u/r', github_branch: 'main', docs_subdir: '' })
  updateProject(p.id, { nome: 'Novo', ultimo_status: 'success' })
  const updated = getProject(p.id)
  expect(updated.nome).toBe('Novo')
  expect(updated.ultimo_status).toBe('success')
})

test('deleteProject remove o projeto', () => {
  const p = createProject('user1', { nome: 'Del', github_repo: 'u/r', github_branch: 'main', docs_subdir: '' })
  deleteProject(p.id)
  expect(getProject(p.id)).toBeNull()
  expect(listProjects('user1')).toHaveLength(0)
})
