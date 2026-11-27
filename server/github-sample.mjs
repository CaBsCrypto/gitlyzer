import { MAX_FILE, MAX_FILES, redactSource } from './analysis-contract.mjs';

export class SampleError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function safePath(value) {
  return typeof value === 'string' && value.length <= 240 && /^[A-Za-z0-9_.@ /+-]+$/.test(value) &&
    value.split('/').every((part) => part && part !== '.' && part !== '..') &&
    !/(^|\/)(?:node_modules|vendor|dist|build|\.git|\.next|\.env[^/]*)(?:\/|$)/i.test(value) &&
    !/(secret|credential|private.?key|\.min\.)/i.test(value);
}

async function getJson(fetcher, url) {
  const response = await fetcher(url, {
    redirect: 'error',
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Gitlyzer-pilot' },
    signal: AbortSignal.timeout(6000),
  });
  if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
    throw new SampleError(429, 'GitHub alcanzó su cuota de lectura pública. Reintenta más tarde.');
  }
  if (response.status === 404) throw new SampleError(404, 'Repositorio público o referencia no disponible.');
  if (!response.ok) throw new SampleError(502, 'GitHub no pudo entregar la información solicitada.');
  return response.json();
}

export async function samplePublic(target, fetcher = fetch) {
  const base = 'https://api.github.com/repos/' + encodeURIComponent(target.owner) + '/' + encodeURIComponent(target.repo);
  const meta = await getJson(fetcher, base);
  if (meta.private !== false || (meta.visibility && meta.visibility !== 'public')) {
    throw new SampleError(403, 'El piloto solo acepta repositorios públicos.');
  }
  if (typeof meta.default_branch !== 'string' || !meta.default_branch) {
    throw new SampleError(422, 'No se pudo identificar la rama predeterminada.');
  }
  const revision = await getJson(fetcher, base + '/commits/' + encodeURIComponent(meta.default_branch));
  const sha = revision.sha;
  if (!/^[0-9a-f]{40}$/i.test(sha ?? '')) throw new SampleError(422, 'No se obtuvo una revisión verificable.');
  const listing = await getJson(fetcher, base + '/git/trees/' + sha + '?recursive=1');
  if (!Array.isArray(listing.tree)) throw new SampleError(502, 'GitHub no entregó un árbol verificable.');
  const candidates = listing.tree
    .filter((file) => file.type === 'blob' && file.mode === '100644' && safePath(file.path) &&
      Number.isInteger(file.size) && file.size > 0 && file.size <= 14000 &&
      (/(^|\/)(?:README\.md|package\.json|Cargo\.toml|go\.mod|requirements\.txt)$/i.test(file.path) ||
       /\.(ts|tsx|js|mjs|jsx|py|go|rs|java|rb|cs|kt|swift)$/i.test(file.path)))
    .sort((a, b) => Number(/^(README\.md|package\.json)$/i.test(b.path)) -
      Number(/^(README\.md|package\.json)$/i.test(a.path)) || a.path.localeCompare(b.path))
    .slice(0, MAX_FILES);
  const reads = await Promise.allSettled(candidates.map(async (file) => {
    const path = file.path.split('/').map(encodeURIComponent).join('/');
    const received = await getJson(fetcher, base + '/contents/' + path + '?ref=' + sha);
    if (received.type !== 'file' || received.encoding !== 'base64' ||
        typeof received.content !== 'string' || received.content.length > 24000) throw new Error('Archivo no disponible.');
    const decoded = Buffer.from(received.content, 'base64').toString('utf8');
    if (!decoded.trim() || decoded.includes('\u0000')) throw new Error('No es texto.');
    return { path: file.path, content: redactSource(decoded).slice(0, MAX_FILE), truncated: decoded.length > MAX_FILE };
  }));
  const files = reads.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
  if (files.length === 0) {
    const rateLimit = reads.find((result) => result.status === 'rejected' && result.reason?.status === 429);
    if (rateLimit?.status === 'rejected') throw rateLimit.reason;
    throw new SampleError(422, 'No se obtuvo una muestra de archivos revisable.');
  }
  return {
    repoName: target.owner + '/' + target.repo,
    sha,
    files,
    unavailable: candidates.filter((_, i) => reads[i].status === 'rejected').map((file) => file.path),
    treeTruncated: listing.truncated === true,
  };
}
