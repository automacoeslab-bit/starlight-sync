process.env.DATA_FILE = require('path').join(require('os').tmpdir(), `builder-test-${Date.now()}.json`)

const { toVercelSlug, getRepoBuildDir, getBuildOutDir } = require('../lib/builder')

test('toVercelSlug retorna string válida para Vercel (somente letras, números, hifens, max 52 chars)', () => {
  const slug = toVercelSlug('550e8400-e29b-41d4-a716-446655440000')
  expect(slug).toMatch(/^[a-z0-9-]+$/)
  expect(slug.length).toBeLessThanOrEqual(52)
})

test('getRepoBuildDir retorna caminho com project id', () => {
  const dir = getRepoBuildDir('abc-123')
  expect(dir).toContain('abc-123')
})

test('getBuildOutDir retorna caminho com project id', () => {
  const dir = getBuildOutDir('abc-123')
  expect(dir).toContain('abc-123')
})

test('toVercelSlug para mesmo id retorna mesmo resultado', () => {
  const id = '550e8400-e29b-41d4-a716-446655440000'
  expect(toVercelSlug(id)).toBe(toVercelSlug(id))
})
