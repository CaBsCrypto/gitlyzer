import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path,root),'utf8');
const paths = {
  config:'vite.config.ts',
  app:'src/App.tsx',
  github:'src/utils/github.ts',
  charts:'src/components/RepoMetricsVisualization.tsx',
  graph:'src/components/RepoDependencyGraph.tsx',
  recommendations:'src/components/RepoRecommendations.tsx',
};
const [config,app,github,charts,graph,recommendations] = await Promise.all(Object.values(paths).map(read));
const findings = [
  { id:'CRED-01', severity:'blocker', open: /process\.env\.GEMINI_API_KEY/.test(config) && /new GoogleGenAI/.test(app), note:'La compilación web no debe incorporar una credencial del proveedor.' },
  { id:'DATA-01', severity:'blocker', open: /analyzedFileContents:\s*result\.analyzedFileContents/.test(app) && /localStorage\.setItem/.test(app), note:'El historial no debe persistir por defecto el contenido descargado.' },
  { id:'REPORT-01', severity:'blocker', open: /generateDemoGraph\(\)/.test(graph) || /defaultTemplates/.test(recommendations) || /generalScore:\s*generalScore\s*\|\|\s*qualityScore\s*\|\|\s*7/.test(charts), note:'Sin evidencia, mostrar no evaluado; no completar con un caso de demostración.' },
  { id:'CACHE-01', severity:'follow-up', open: /new Map<string,\s*\{\s*sha: string;\s*result: string\s*\}>/.test(github), note:'Separar contexto, modo, modelo y permisos al reutilizar informes.' },
];
const result = {
  check:'static release preflight',
  scope:'Local source only. Heuristics detect known patterns, not all risks. No external calls.',
  findings: findings.map(({id,severity,open,note})=>({id,severity,status:open?'needs-review':'pattern-not-found',note})),
};
if(process.argv.includes('--json')) console.log(JSON.stringify(result,null,2));
else for(const f of result.findings) console.log(`${f.status} ${f.severity} ${f.id}: ${f.note}`);
if(process.argv.includes('--strict') && findings.some(f=>f.open&&f.severity==='blocker')) process.exitCode=1;
