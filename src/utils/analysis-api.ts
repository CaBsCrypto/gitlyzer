export interface ReportResponse {
  version: 1;
  status: 'sample';
  kind: 'public' | 'synthetic';
  repoName: string;
  mode: string;
  revision: string | null;
  modelRequested: string;
  modelActual: string | null;
  files: { path: string; truncated: boolean }[];
  unavailable: string[];
  treeTruncated: boolean;
  findings: { severity: string; title: string; reason: string; recommendation: string; path: string; line: number }[];
  discarded: number;
}

export async function requestAnalysis(target: { kind: 'public'; url: string } |
  { kind: 'synthetic'; code: string; confirmSynthetic: true }, accessCode: string, mode: string, model: string) {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessCode },
    cache: 'no-store',
    redirect: 'error',
    body: JSON.stringify({ ...target, mode, model }),
  });
  if (!response.headers.get('content-type')?.startsWith('application/json')) throw new Error('El servidor de análisis no está disponible.');
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'No se pudo generar el análisis.');
  if (data.version !== 1 || data.status !== 'sample' || !Array.isArray(data.files) ||
      !Array.isArray(data.findings) || !Array.isArray(data.unavailable)) throw new Error('Se recibió un informe con un formato no compatible.');
  return data as ReportResponse;
}

export function reportMarkdown(result: ReportResponse) {
  const text = [
    '# Informe de Gitlyzer',
    '',
    '- Objetivo: ' + result.repoName,
    '- Revisión: ' + (result.revision ?? 'No aplica: fragmento sintético'),
    '- Modo: ' + result.mode,
    '- Modelo solicitado: ' + result.modelRequested,
    '- Modelo informado por el proveedor: ' + (result.modelActual ?? 'No informado'),
    '- Alcance: solo muestra; cobertura, puntuaciones y métricas no evaluadas.',
    '',
    '## Evidencia de la muestra',
    ...result.files.map((file) => '- ' + file.path + (file.truncated ? ' (truncado)' : '')),
    ...(result.treeTruncated ? ['- El árbol devuelto por GitHub es incompleto.'] : []),
    ...result.unavailable.map((path) => '- No entregado por GitHub: ' + path),
    '',
    '## Hallazgos',
    ...(result.discarded ? ['Se omitieron ' + result.discarded + ' hallazgos sin evidencia verificable.', ''] : []),
  ];
  if (!result.findings.length) text.push('No hay hallazgos sustentados en esta muestra. No implica ausencia de problemas.');
  for (const item of result.findings) {
    text.push('', '### [' + item.severity + '] ' + item.title, 'Fuente: ' + item.path + ':' + item.line,
      item.reason, 'Recomendación: ' + item.recommendation);
  }
  return text.join('\n');
}
