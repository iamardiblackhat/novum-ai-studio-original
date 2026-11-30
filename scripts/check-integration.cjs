// Run after npm run build -- --webpack. No mock servers or provider responses.
globalThis.AsyncLocalStorage = require('node:async_hooks').AsyncLocalStorage;
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { NextRequest } = require('next/server');
const checks = [];
const load = route => require(path.resolve(`.next/server/app/api/${route}/route.js`)).routeModule.userland;
async function post(route, body, expected) {
  const request = new NextRequest(`http://localhost:3000/api/${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const result = await load(route).POST(request);
  assert.equal(result.status, expected, `${route}: ${await result.clone().text()}`);
  const data = await result.json();
  assert.equal(typeof data.error, 'string');
  assert.equal(data.url, undefined);
  checks.push(`${route}: HTTP ${expected}, no fabricated result`);
}
(async () => {
  await post('video', { prompt: '' }, 400);
  await post('video', { prompt: 'A moving red ball', model: 'wan' }, 422);
  await post('video', { prompt: 'A moving red ball', model: 'agnes', duration: 0 }, 422);
  await post('video', { prompt: 'A moving red ball', model: 'agnes', duration: 3 }, 422);
  await post('video', { prompt: 'A moving red ball', model: 'agnes', duration: 13 }, 422);
  await post('image', { prompt: 'A red ball', model: 'flux' }, 422);
  await post('audio', { text: 'Hello', model: 'kokoro' }, 422);
  await post('chat', { messages: [] }, 400);
  await post('chat', { messages: [{ role: 'user', content: 'Hello' }], model: 'invented-model' }, 422);
  await post('automations', { event: 'send.email', prompt: 'Hello' }, 422);
  // Compile the real proxy module in memory; use Next's actual Request/Response.
  const source = fs.readFileSync('proxy.ts', 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = new Module(path.resolve('proxy.ts'), module); mod.filename = path.resolve('proxy.ts'); mod.paths = module.paths; mod._compile(compiled, mod.filename);
  const proxy = mod.exports.proxy;
  const oldToken = process.env.STUDIO_ACCESS_TOKEN; const oldMode = process.env.NODE_ENV;
  delete process.env.STUDIO_ACCESS_TOKEN; process.env.NODE_ENV = 'production';
  assert.equal(proxy(new NextRequest('https://studio.example/')).status, 503);
  assert.equal(proxy(new NextRequest('http://localhost:3000/')).status, 503);
  process.env.STUDIO_ACCESS_TOKEN = 'integration-check-password';
  assert.equal(proxy(new NextRequest('https://studio.example/')).status, 401);
  assert.equal(proxy(new NextRequest('https://studio.example/', { headers: { authorization: `Basic ${Buffer.from('studio:integration-check-password').toString('base64')}` } })).headers.get('x-middleware-next'), '1');
  assert.equal(proxy(new NextRequest('https://studio.example/api/video', { method: 'POST', headers: { origin: 'https://another.example' } })).status, 403);
  const localWrite = new NextRequest('http://localhost:3000/api/chat', { method: 'POST', headers: { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', authorization: `Basic ${Buffer.from('studio:integration-check-password').toString('base64')}` } });
  assert.equal(proxy(localWrite).headers.get('x-middleware-next'), '1');
  checks.push('Same-origin writes survive Next development hostname normalization');
  if (oldToken === undefined) delete process.env.STUDIO_ACCESS_TOKEN; else process.env.STUDIO_ACCESS_TOKEN = oldToken;
  process.env.NODE_ENV = oldMode;
  checks.push('Hosted access: missing password blocked, wrong password blocked, correct password accepted, cross-site write blocked');
  // Unknown operations are rejected before fetching any upstream destination.
  const result = await load('agnes/[...path]').GET(new NextRequest('http://localhost:3000/api/agnes/private'), { params: Promise.resolve({ path: ['private'] }) });
  assert.equal(result.status, 404);
  checks.push('Agnes proxy rejects unlisted operations');
  console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
