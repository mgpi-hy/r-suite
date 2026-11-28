import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { completeText, listModels, providerDefaults, saveModelConfig } from '../model-client.ts'
import { extractArguments, suggestGaps } from '../../riposte/src/engine/llm.ts'
import { analyzeText } from '../../rhetor/src/engine/api.ts'

// Real HTTP serialization boundary; synthetic model replies are independent fixtures.
async function server(t, reply) {
  const requests = []
  const http = createServer(async (req, res) => {
    let raw = ''; for await (const chunk of req) raw += chunk
    const entry = { path: req.url, headers: req.headers, body: raw ? JSON.parse(raw) : null }
    requests.push(entry)
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(reply(entry)))
  })
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => { http.close(resolve); http.closeAllConnections() }))
  return { requests, baseUrl: `http://127.0.0.1:${http.address().port}/v1` }
}
const completion = content => ({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] })

test('local models list and complete without a key, preserving role and token settings', async t => {
  const s = await server(t, req => req.path.endsWith('/models') ? { data: [{ id: 'local-test' }] } : completion('Hello locally.'))
  const config = { ...providerDefaults('ollama'), baseUrl: s.baseUrl, model: 'local-test' }
  assert.deepEqual(await listModels(config), ['local-test'])
  assert.equal(await completeText(config, 'Brief.', 'Hello?', 77), 'Hello locally.')
  assert.equal(s.requests[1].path, '/v1/chat/completions')
  assert.equal(s.requests[1].headers.authorization, undefined)
  assert.deepEqual(s.requests[1].body, { model: 'local-test', max_tokens: 77, stream: false, messages: [{ role: 'system', content: 'Brief.' }, { role: 'user', content: 'Hello?' }] })
})

test('Anthropic and compatible providers use their own credentials and response formats', async t => {
  const s = await server(t, req => req.path.endsWith('/messages') ? { content: [{ type: 'text', text: 'Anthropic fixture' }] } : completion('Compatible fixture'))
  assert.equal(await completeText({ provider: 'anthropic', baseUrl: s.baseUrl, model: 'a', apiKey: 'test-a' }, 'S', 'U'), 'Anthropic fixture')
  assert.equal(s.requests[0].headers['x-api-key'], 'test-a')
  assert.equal(s.requests[0].headers.authorization, undefined)
  assert.equal(s.requests[0].body.system, 'S')
  assert.equal(await completeText({ provider: 'openai-compatible', baseUrl: s.baseUrl, model: 'b', apiKey: 'test-b' }, 'S', 'U'), 'Compatible fixture')
  assert.equal(s.requests[1].headers.authorization, 'Bearer test-b')
  assert.equal(s.requests[1].headers['x-api-key'], undefined)
  assert.equal(providerDefaults('lmstudio').apiKey, '')
})

test('truncated and empty replies fail instead of becoming successful results', async t => {
  let truncated = true
  const s = await server(t, () => truncated ? { choices: [{ finish_reason: 'length', message: { content: 'partial' } }] } : completion(''))
  const config = { ...providerDefaults('lmstudio'), baseUrl: s.baseUrl, model: 'test' }
  await assert.rejects(completeText(config, 'S', 'U'), /truncated/)
  truncated = false
  await assert.rejects(completeText(config, 'S', 'U'), /no text/)
})

test('Riposte extraction and gap analysis route through the saved key-free provider', async t => {
  const node = { id: 'fixture', node_type: 'Claim', label: 'Protect habitats', body: 'Protect habitats.', children: [] }
  const s = await server(t, req => completion(JSON.stringify(req.body.messages[0].content.includes('Extract a hierarchical') ? [node] : ['Missing evidence for the claim.'])))
  saveModelConfig('riposte', { ...providerDefaults('ollama'), baseUrl: s.baseUrl, model: 'test' })
  const result = await extractArguments('Protect habitats.', 'Generic', ['Claim'])
  assert.equal(result[0].label, 'Protect habitats')
  assert.deepEqual(await suggestGaps(result, 'analogy'), ['Missing evidence for the claim.'])
  assert.ok(s.requests.every(req => !req.headers.authorization))
})

test('Rhetor preserves the input and does not reuse results across providers', async t => {
  const summary = { primary_techniques: [], strategy_characterization: 'Neutral.', category_distribution: {}, interaction_pairs: [], divergence_flags: [], overall_density: 'sparse' }
  const s = await server(t, () => completion(JSON.stringify({ annotations: [], summary, raw_text: 'model changed this' })))
  const config = { ...providerDefaults('ollama'), baseUrl: s.baseUrl, model: 'first' }
  saveModelConfig('rhetor', config)
  const req = { text: 'A plain statement.', sensitivity: 'medium' }
  assert.equal((await analyzeText(req)).raw_text, req.text)
  await analyzeText(req)
  assert.equal(s.requests.length, 1)
  saveModelConfig('rhetor', { ...config, model: 'second' })
  await analyzeText(req)
  assert.equal(s.requests.length, 2)
  assert.equal(s.requests[1].body.model, 'second')
})
