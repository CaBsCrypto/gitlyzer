import { createHash, timingSafeEqual } from 'node:crypto';
import { FRAGMENT_FILE, MAX_BODY_BYTES, REPORT_VERSION, checkedFindings, parseRequest, redactSource } from './analysis-contract.mjs';
import { SampleError, samplePublic } from './github-sample.mjs';

function reply(res, status, value) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(value));
}

function authorized(header, secret) {
  if (typeof header !== 'string' || header.length > 300 || !header.startsWith('Bearer ')) return false;
  const hash = (value) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(header.slice(7)), hash(secret));
}

function parseBody(input) {
  if (input == null) return null;
  const raw = typeof input === 'string' || Buffer.isBuffer(input) ? input.toString() : JSON.stringify(input);
  if (!raw || Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

// Pilot safeguard only. An enabled public release needs real identities and a distributed quota.
export function createAnalysisHandler({ generate, sample = samplePublic, env = () => process.env, now = Date.now } = {}) {
  let attempts = [];
  let inflight = 0;
  return async function analyze(req, res) {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return reply(res, 405, { error: 'Método no permitido.' });
    }
    const settings = env();
    const secret = settings.GITLYZER_ACCESS_CODE;
    const apiKey = settings.GEMINI_API_KEY;
    if (!apiKey || !secret || secret.length < 24 || secret.length > 250 || typeof generate !== 'function') {
      return reply(res, 503, { error: 'El análisis del piloto no está habilitado.' });
    }
    if (!authorized(req.headers.authorization, secret)) {
      return reply(res, 401, { error: 'Código de acceso incorrecto o ausente.' });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
      return reply(res, 415, { error: 'Se espera JSON.' });
    }
    if (Number(req.headers['content-length']) > MAX_BODY_BYTES) {
      return reply(res, 413, { error: 'La solicitud supera el tamaño permitido.' });
    }
    const parsed = parseRequest(parseBody(req.body));
    if (!parsed) return reply(res, 400, { error: 'Entrada inválida: utiliza un repositorio público o un fragmento sintético confirmado.' });

    const instant = now();
    attempts = attempts.filter((time) => instant - time < 3600000);
    if (inflight >= 2 || attempts.length >= 12 || attempts.filter((time) => instant - time < 60000).length >= 3) {
      res.setHeader('Retry-After', '60');
      return reply(res, 429, { error: 'Cuota temporal del piloto alcanzada.' });
    }
    attempts.push(instant);
    inflight++;
    try {
      const source = parsed.kind === 'public' ? await sample(parsed.target) : {
        repoName: 'Fragmento sintético', sha: null, unavailable: [], treeTruncated: false,
        files: [{ path: FRAGMENT_FILE, content: redactSource(parsed.code), truncated: false }],
      };
      const body = JSON.stringify({ mode: parsed.mode, revision: source.sha, files: source.files });
      const modelResponse = await generate({ apiKey, model: parsed.model, contents: body });
      const { findings, discarded } = checkedFindings(modelResponse.text, source.files);
      return reply(res, 200, {
        version: REPORT_VERSION,
        status: 'sample',
        kind: parsed.kind,
        repoName: source.repoName,
        mode: parsed.mode,
        revision: source.sha,
        modelRequested: parsed.model,
        modelActual: typeof modelResponse.modelVersion === 'string' ? modelResponse.modelVersion.slice(0, 120) : null,
        files: source.files.map(({ path, truncated }) => ({ path, truncated })),
        unavailable: source.unavailable,
        treeTruncated: source.treeTruncated,
        findings,
        discarded,
      });
    } catch (err) {
      if (err instanceof SampleError) return reply(res, err.status, { error: err.message });
      return reply(res, 502, { error: 'No se obtuvo una respuesta verificable. No se generó un informe.' });
    } finally {
      inflight--;
    }
  };
}
