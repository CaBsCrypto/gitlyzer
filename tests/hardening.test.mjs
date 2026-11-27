import assert from 'node:assert/strict';
import test from 'node:test';
import { Buffer } from 'node:buffer';
import { checkedFindings, parseRequest, redactSource } from '../server/analysis-contract.mjs';
import { createAnalysisHandler } from '../server/analysis-handler.mjs';
import { samplePublic } from '../server/github-sample.mjs';

const model = 'gemini-3.5-flash';
const mode = '--quick';
const code = 'const message = "hola";';
const valid = { kind: 'synthetic', code, confirmSynthetic: true, mode, model };
const secret = 'synthetic-test-pilot-code-123';
const key = 'not-a-real-provider-key';
const source = [{ path: 'fragmento-sintetico.txt', content: code }];
const validFinding = { severity: 'baja', title: 'Nombre genérico', reason: 'Se puede hacer más claro.',
  recommendation: 'Elige un nombre que explique su uso.', path: source[0].path, line: 1, quote: code };

test('allowlist request modes, model, URL and consent', () => {
  assert.ok(parseRequest(valid));
  assert.equal(parseRequest({ ...valid, confirmSynthetic: false }), null);
  assert.equal(parseRequest({ ...valid, model: 'unexpected' }), null);
  assert.equal(parseRequest({ ...valid, code: 'x'.repeat(7001) }), null);
  assert.equal(parseRequest({ ...valid, kind: 'public', url: 'https://example.org/team/repo' }), null);
  assert.deepEqual(parseRequest({ ...valid, kind: 'public', url: 'https://github.com/team/repo' }).target, { owner: 'team', repo: 'repo' });
});

test('redaction preserves lines and removes fixture values', () => {
  const input = 'GEMINI_API_KEY="private-placeholder"\nconst ok = true;';
  assert.equal(redactSource(input), '[REDACTADO]\nconst ok = true;');
});

test('discard mismatched evidence and do not export snippets or scores', () => {
  const result = checkedFindings(JSON.stringify({ version: 1, scores: { general: 10 }, findings: [
    validFinding, { ...validFinding, line: 2 }, { ...validFinding, path: 'not-read.js' },
  ] }), source);
  assert.equal(result.discarded, 2);
  assert.equal(result.findings.length, 1);
  assert.equal('quote' in result.findings[0], false);
  assert.equal('scores' in result, false);
  assert.throws(() => checkedFindings('{"version":99,"findings":[]}', source));
});

function request(handler, body = valid, options = {}) {
  const req = { method: 'POST', headers: { authorization: 'Bearer ' + secret, 'content-type': 'application/json' }, body, ...options };
  const headers = {};
  const res = { setHeader(k, v) { headers[k] = v; }, end(value) { this.value = JSON.parse(value); } };
  return handler(req, res).then(() => ({ status: res.statusCode, value: res.value, headers }));
}

test('fails closed on unconfigured, unauthenticated and over-size requests', async () => {
  let calls = 0;
  const generate = async () => { calls++; };
  const closed = createAnalysisHandler({ generate, env: () => ({}) });
  assert.equal((await request(closed)).status, 503);
  const handler = createAnalysisHandler({ generate, env: () => ({ GEMINI_API_KEY: key, GITLYZER_ACCESS_CODE: secret }) });
  assert.equal((await request(handler, valid, { headers: {} })).status, 401);
  assert.equal((await request(handler, valid, { headers: { authorization: 'Bearer ' + secret, 'content-type': 'application/json', 'content-length': '20000' } })).status, 413);
  assert.equal(calls, 0);
});

test('server returns provenance without sources, sets no-store and applies quota', async () => {
  const handler = createAnalysisHandler({
    env: () => ({ GEMINI_API_KEY: key, GITLYZER_ACCESS_CODE: secret }), now: () => 1000,
    generate: async ({ apiKey, model: requested, contents }) => {
      assert.equal(apiKey, key);
      assert.equal(requested, model);
      assert.equal(JSON.parse(contents).files[0].content, code);
      return { text: JSON.stringify({ version: 1, findings: [validFinding] }), modelVersion: 'mock-model-v1' };
    },
  });
  const result = await request(handler);
  assert.equal(result.status, 200);
  assert.equal(result.headers['Cache-Control'], 'no-store');
  assert.equal(result.value.modelActual, 'mock-model-v1');
  assert.equal(result.value.findings.length, 1);
  assert.equal(JSON.stringify(result.value).includes(code), false);
  assert.equal(JSON.stringify(result.value).includes(key), false);
  assert.equal((await request(handler)).status, 200);
  assert.equal((await request(handler)).status, 200);
  assert.equal((await request(handler)).status, 429);
});

test('GitHub private visibility stops before fetching files', async () => {
  let calls = 0;
  await assert.rejects(samplePublic({ owner: 'demo', repo: 'repo' }, async () => {
    calls++;
    return Response.json({ private: true });
  }), (err) => err.status === 403);
  assert.equal(calls, 1);
});

test('public samples use one exact revision; failed files and truncation stay visible', async () => {
  const sha = 'a'.repeat(40);
  const calls = [];
  const sample = await samplePublic({ owner: 'demo', repo: 'repo' }, async (url, options) => {
    calls.push(url);
    assert.equal('Authorization' in options.headers, false);
    if (url.endsWith('/demo/repo')) return Response.json({ private: false, default_branch: 'main' });
    if (url.endsWith('/commits/main')) return Response.json({ sha });
    if (url.includes('/git/trees/')) return Response.json({ truncated: true, tree:
      ['app.ts', 'missing.ts', '.env.example'].map((path) => ({ path, type: 'blob', mode: '100644', size: 8000 })) });
    if (url.includes('/contents/missing.ts')) return Response.json({}, { status: 404 });
    assert.ok(url.endsWith('/contents/app.ts?ref=' + sha));
    return Response.json({ type: 'file', encoding: 'base64', content: Buffer.from('x'.repeat(8000)).toString('base64') });
  });
  assert.equal(sample.sha, sha);
  assert.equal(sample.treeTruncated, true);
  assert.equal(sample.files[0].truncated, true);
  assert.deepEqual(sample.unavailable, ['missing.ts']);
  assert.ok(calls.every((url) => !url.includes('.env')));
});
