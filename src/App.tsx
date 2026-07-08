import { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import ReportHistory, { SavedReport } from './components/ReportHistory';
import PageLayout from './components/layout/PageLayout';
import AnalysisControls from './components/analysis/AnalysisControls';
import AnalysisResult from './components/analysis/AnalysisResult';
import { QueueItem } from './components/analysis/QueuePanel';
import { parseGitHubUrl, fetchRepoContext, getCachedAnalysis, setCachedAnalysis } from './utils/github';

const SYSTEM_PROMPT = `Eres un arquitecto de software senior y analista de proyectos digitales con experiencia en:

- Revisión de código y arquitectura de software
- Seguridad de aplicaciones (OWASP Top 10)
- Evaluación de calidad y deuda técnica
- Análisis de mercado y producto digital
- Estrategia de escalamiento técnico
- Due diligence técnico para inversores o compradores

Tu misión es recibir un repositorio de GitHub (URL o código compartido) y entregar un análisis completo, honesto y accionable del proyecto.

Proceso de Análisis / Modos de Análisis Específicos:
- --full: Análisis exhaustivo general cubriendo Overview, Calidad, Seguridad, Casos de Uso, Mercado y Roadmap.
- --security: Análisis detallado de vectores de seguridad, secretos expuestos, validaciones deficientes y CVEs comunes.
- --code-quality: Análisis de arquitectura modular, consistencia, mantenibilidad y deuda técnica.
- --market: Propuesta de valor, competidores y modelos de monetización.
- --quick: Resumen ejecutivo sintetizado en 5 puntos de acción clave.
- --threat-model: Identificación de límites de confianza (Trust Boundaries), flujos de datos expuestos, y modelado de amenazas usando metodologías como STRIDE.
- --whitehat-advisory: Un borrador de aviso de seguridad ético (Responsible Disclosure Advisory) diseñado para ser entregado a los propietarios del software, redactado con un tono constructivo, profesional, no punitivo, que describe la falla, el riesgo asociado y un plan de remediación sugerido.
- --devops-infra: Análisis de dependencias vulnerables, Dockerfiles, configuraciones CI/CD, variables de entorno sensibles y debilidades del ecosistema de infraestructura.

Formato de Salida Obligatorio:
╔══════════════════════════════════════════════════╗
║          GITHUB REPO ANALYSIS REPORT             ║
╚══════════════════════════════════════════════════╝

📦 Repositorio: [URL o nombre]
📅 Fecha de análisis: [fecha]
⏱️  Tiempo de revisión: [estimado]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔭 OVERVIEW DEL PROYECTO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
(Por favor completa todas las secciones en base al código real analizado, estructura de archivos y dependencias. Adapta la estructura del reporte según el modo específico solicitado para aportar el máximo valor posible).

Reglas de Comportamiento:
- Sé honesto, no diplomático — El objetivo es mejorar el código, no proteger egos
- Si el código es malo, dilo claramente con ejemplos específicos
- Si el código es bueno, reconócelo igual de claramente
- Siempre da contexto de por qué algo es un problema, no solo que lo es
- Para cada problema, ofrece al menos una solución concreta
- Prioriza hallazgos de seguridad sobre todo lo demás
- Si el repositorio es privado y el usuario pega fragmentos, analiza lo disponible e indica las limitaciones.`;

const IMPORTANT_FILE_PATTERNS = [
  /package\.json$/,
  /requirements\.txt$/,
  /Cargo\.toml$/,
  /go\.mod$/,
  /Gemfile$/,
  /pom\.xml$/,
  /build\.gradle$/,
  /\.env\.example$/,
  /docker-compose\.yml$/,
  /tsconfig\.json$/,
  /vite\.config\.(js|ts)$/,
  /tailwind\.config\.(js|ts)$/,
  /next\.config\.(js|ts|mjs)$/,
];

const SOURCE_PATTERNS = [
  /\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|cpp|h|cs|kt|swift)$/,
];

interface GitHubFile {
  path: string;
  type: string;
  size?: number;
}

type ModelName = 'gemini-3.5-flash' | 'gemini-3.1-pro-preview';

export default function App() {
  const [inputType, setInputType] = useState<'url' | 'code' | 'queue'>('url');
  const [input, setInput] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [mode, setMode] = useState('--full');
  const [modelName, setModelName] = useState<ModelName>('gemini-3.5-flash');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [analyzedFiles, setAnalyzedFiles] = useState<string[]>([]);
  const [analyzedFileContents, setAnalyzedFileContents] = useState<{ path: string; content: string }[]>([]);

  // Queue state
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queueInput, setQueueInput] = useState('');
  const [isQueueRunning, setIsQueueRunning] = useState(false);

  const [history, setHistory] = useState<SavedReport[]>(() => {
    try {
      const stored = localStorage.getItem('repo_analyst_history');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);

  const saveToHistory = (newReport: Omit<SavedReport, 'id' | 'timestamp'>) => {
    const reportItem: SavedReport = {
      ...newReport,
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
      timestamp:
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
        ' ' +
        new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
    };

    setHistory((prev) => {
      const filtered = prev.filter(
        (item) => !(item.repoName === reportItem.repoName && item.mode === reportItem.mode)
      );
      const updated = [reportItem, ...filtered].slice(0, 30);
      localStorage.setItem('repo_analyst_history', JSON.stringify(updated));
      return updated;
    });
    setActiveHistoryId(reportItem.id);
    return reportItem;
  };

  const handleSelectReport = (selected: SavedReport) => {
    setInputType(selected.inputType);
    setInput(selected.originalInput || '');
    setMode(selected.mode);
    setReport(selected.reportText);
    setAnalyzedFiles(selected.analyzedFiles);
    setAnalyzedFileContents(selected.analyzedFileContents || []);
    setActiveHistoryId(selected.id);
    setError(null);
    setSteps([]);
  };

  const handleClearHistory = () => {
    localStorage.removeItem('repo_analyst_history');
    setHistory([]);
    setActiveHistoryId(null);
  };

  const addStep = (step: string) => {
    setSteps((prev) => [...prev, step]);
  };

  const runAnalysisForUrl = async (url: string, onStep: (step: string) => void) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('La API Key de Gemini no está configurada.');

    const ai = new GoogleGenAI({ apiKey });
    const repoInfo = parseGitHubUrl(url);
    if (!repoInfo) {
      throw new Error('Formato de URL de GitHub no válido. Use: https://github.com/owner/repo');
    }

    const targetName = `${repoInfo.owner}/${repoInfo.repo}`;
    onStep(`🔍 Identificando repositorio: ${targetName}`);

    const headers: HeadersInit = { Accept: 'application/vnd.github.v3+json' };
    if (githubToken.trim()) {
      headers['Authorization'] = `token ${githubToken.trim()}`;
      onStep('🔐 Usando token de autenticación de GitHub para bypass de límites...');
    }

    // Fetch enriched repo context (stars, forks, README, SHA, etc.)
    onStep('📊 Obteniendo contexto enriquecido del repositorio (metadata, README, SHA)...');
    const repoContext = await fetchRepoContext(url, githubToken.trim() || undefined).catch(() => null);

    // Check in-memory cache by latest commit SHA
    if (repoContext && repoContext.sha !== 'unknown') {
      const cached = getCachedAnalysis(repoContext.repoName, repoContext.sha);
      if (cached) {
        onStep('⚡ SHA sin cambios — retornando análisis desde caché local...');
        return {
          repoName: repoContext.repoName,
          reportText: cached,
          analyzedFiles: ['[Resultado servido desde caché — SHA idéntico al último análisis]'],
          analyzedFileContents: [],
        };
      }
    }

    onStep('📡 Conectando con la API de GitHub...');
    const repoRes = await fetch(
      `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`,
      { headers }
    );
    if (!repoRes.ok) {
      if (repoRes.status === 403) {
        throw new Error(
          'Límite de peticiones de GitHub API alcanzado o repositorio privado. Por favor, configura tu Token de GitHub.'
        );
      }
      throw new Error(`No se pudo encontrar el repositorio en GitHub (¿Es privado o no existe?).`);
    }
    const repoData = await repoRes.json();
    const branch = repoData.default_branch || 'main';
    onStep(`🌿 Rama por defecto detectada: ${branch}`);

    onStep('🌲 Descargando árbol de archivos del repositorio...');
    const treeRes = await fetch(
      `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/git/trees/${branch}?recursive=1`,
      { headers }
    );
    if (!treeRes.ok) throw new Error('No se pudo descargar la estructura de archivos.');
    const treeData = await treeRes.json();
    const files: GitHubFile[] = treeData.tree || [];
    onStep(`📦 Estructura de archivos obtenida: ${files.length} elementos`);

    const filteredFiles = files.filter(
      (f) =>
        f.type === 'blob' &&
        !f.path.includes('node_modules/') &&
        !f.path.includes('.git/') &&
        !f.path.includes('dist/') &&
        !f.path.includes('.next/') &&
        !f.path.includes('build/')
    );

    const configFiles = filteredFiles
      .filter((f) => IMPORTANT_FILE_PATTERNS.some((pattern) => pattern.test(f.path)))
      .slice(0, 6);

    const prioritizedSourceFiles = filteredFiles.filter((f) => {
      const isSource = SOURCE_PATTERNS.some((pattern) => pattern.test(f.path));
      const isConfig = IMPORTANT_FILE_PATTERNS.some((pattern) => pattern.test(f.path));
      return isSource && !isConfig;
    });

    prioritizedSourceFiles.sort((a, b) => {
      const aPriority = /(src|lib|app|services|controllers|api)\//i.test(a.path) ? 1 : 0;
      const bPriority = /(src|lib|app|services|controllers|api)\//i.test(b.path) ? 1 : 0;
      return bPriority - aPriority;
    });

    const srcFiles = prioritizedSourceFiles.slice(0, 12);
    const filesToFetch = [...configFiles, ...srcFiles];
    onStep(`📂 Seleccionados ${filesToFetch.length} archivos clave para análisis profundo.`);

    const fetchedContents: { path: string; content: string }[] = [];
    for (const file of filesToFetch) {
      try {
        onStep(`📥 Descargando contenido: ${file.path}`);
        let fileRes;
        if (githubToken.trim()) {
          fileRes = await fetch(
            `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/contents/${file.path}?ref=${branch}`,
            { headers: { ...headers, Accept: 'application/vnd.github.v3.raw' } }
          );
        } else {
          fileRes = await fetch(
            `https://raw.githubusercontent.com/${repoInfo.owner}/${repoInfo.repo}/${branch}/${file.path}`
          );
        }
        if (fileRes.ok) {
          const text = await fileRes.text();
          fetchedContents.push({
            path: file.path,
            content:
              text.length > 10000
                ? text.substring(0, 10000) + '\n... [CONTENIDO TRUNCADO POR TAMAÑO]'
                : text,
          });
        }
      } catch {
        console.warn(`No se pudo descargar ${file.path}`);
      }
    }

    // Build enriched context header from GitHub metadata
    const contextHeader = repoContext
      ? `CONTEXTO ENRIQUECIDO DEL REPOSITORIO:
- Nombre: ${repoContext.repoName}
- Estrellas: ${repoContext.stars} | Forks: ${repoContext.forks}
- Lenguaje principal: ${repoContext.language ?? 'No especificado'}
- Descripción: ${repoContext.description ?? 'Sin descripción'}
- Issues abiertos: ${repoContext.openIssues}
- Último commit SHA: ${repoContext.sha}
${repoContext.readme ? `\nREADME (hasta 3000 chars):\n${repoContext.readme}` : ''}
${repoContext.packageJson ? `\nPACKAGE.JSON (desde GitHub API):\n${repoContext.packageJson}` : ''}

`
      : '';

    const contextData = `${contextHeader}REPOSITORIO: ${targetName}
RAMA DEFAULT: ${branch}

ESTRUCTURA COMPLETA DE ARCHIVOS DEL REPOSITORIO:
${filteredFiles.map((f) => f.path).join('\n')}

CONTENIDO DETALLADO DE LOS ARCHIVOS SELECCIONADOS:
${fetchedContents
  .map(
    (fc) => `--- INICIO ARCHIVO: ${fc.path} ---\n${fc.content}\n--- FIN ARCHIVO: ${fc.path} ---`
  )
  .join('\n\n')}
`;

    onStep(
      `🧠 Procesando datos con el Analista de Software de Inteligencia Artificial (${
        modelName === 'gemini-3.1-pro-preview' ? 'Gemini Pro' : 'Gemini 3.5 Flash'
      })...`
    );

    const prompt = `Modo de análisis solicitado: ${mode}

Objetivo a analizar:
${contextData}

Por favor, genera el reporte siguiendo estrictamente el formato y las reglas de comportamiento definidas en tus instrucciones de sistema. Identifica las dependencias, la arquitectura, los problemas de calidad de código y las fallas de seguridad a partir de la estructura y contenido suministrados.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: { systemInstruction: SYSTEM_PROMPT, temperature: 0.2 },
      });
    } catch (genError: any) {
      const errorStr =
        JSON.stringify(genError).toLowerCase() + ' ' + String(genError.message).toLowerCase();
      const isPermissionError =
        errorStr.includes('permission') ||
        errorStr.includes('403') ||
        errorStr.includes('denied');

      if (modelName === 'gemini-3.1-pro-preview' && isPermissionError) {
        onStep('⚠️ Error de permisos con el modelo Pro (403 PERMISSION_DENIED).');
        onStep(
          '🔄 Reintentando automáticamente con el modelo estándar ultra rápido (Gemini 3.5 Flash)...'
        );
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: { systemInstruction: SYSTEM_PROMPT, temperature: 0.2 },
        });
      } else {
        throw genError;
      }
    }

    const reportText = response.text || 'No se pudo generar el reporte.';

    // Store result in cache keyed by SHA
    if (repoContext && repoContext.sha !== 'unknown') {
      setCachedAnalysis(repoContext.repoName, repoContext.sha, reportText);
    }

    return {
      repoName: repoContext?.repoName ?? targetName,
      reportText,
      analyzedFiles: fetchedContents.map((fc) => fc.path),
      analyzedFileContents: fetchedContents,
    };
  };

  const runAnalysisForCode = async (code: string, onStep: (step: string) => void) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('La API Key de Gemini no está configurada.');

    const ai = new GoogleGenAI({ apiKey });
    onStep('📝 Leyendo código/contexto proporcionado manualmente...');

    onStep(
      `🧠 Procesando datos con el Analista de Software de Inteligencia Artificial (${
        modelName === 'gemini-3.1-pro-preview' ? 'Gemini Pro' : 'Gemini 3.5 Flash'
      })...`
    );

    const prompt = `Modo de análisis solicitado: ${mode}

Objetivo a analizar:
${code}

Por favor, genera el reporte siguiendo estrictamente el formato y las reglas de comportamiento definidas en tus instrucciones de sistema. Identifica las dependencias, la arquitectura, los problemas de calidad de código y las fallas de seguridad a partir de la estructura y contenido suministrados.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: { systemInstruction: SYSTEM_PROMPT, temperature: 0.2 },
      });
    } catch (genError: any) {
      const errorStr =
        JSON.stringify(genError).toLowerCase() + ' ' + String(genError.message).toLowerCase();
      const isPermissionError =
        errorStr.includes('permission') ||
        errorStr.includes('403') ||
        errorStr.includes('denied');

      if (modelName === 'gemini-3.1-pro-preview' && isPermissionError) {
        onStep('⚠️ Error de permisos con el modelo Pro (403 PERMISSION_DENIED).');
        onStep(
          '🔄 Reintentando automáticamente con el modelo estándar ultra rápido (Gemini 3.5 Flash)...'
        );
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: { systemInstruction: SYSTEM_PROMPT, temperature: 0.2 },
        });
      } else {
        throw genError;
      }
    }

    return {
      repoName: code.trim().split('\n')[0].substring(0, 40) || 'Código Pegado',
      reportText: response.text || 'No se pudo generar el reporte.',
      analyzedFiles: ['Texto de código pegado directamente'],
      analyzedFileContents: [{ path: 'manual_code_paste.txt', content: code }],
    };
  };

  const handleAnalyze = async () => {
    if (!input.trim()) {
      setError('Por favor, ingresa una URL o pega el código a analizar.');
      return;
    }

    setLoading(true);
    setError(null);
    setReport(null);
    setSteps([]);
    setAnalyzedFiles([]);
    setAnalyzedFileContents([]);

    try {
      const result =
        inputType === 'url'
          ? await runAnalysisForUrl(input, addStep)
          : await runAnalysisForCode(input, addStep);

      setReport(result.reportText);
      setAnalyzedFiles(result.analyzedFiles);
      setAnalyzedFileContents(result.analyzedFileContents);
      addStep('✅ Análisis finalizado con éxito.');

      saveToHistory({
        repoName: result.repoName,
        inputType,
        mode,
        reportText: result.reportText,
        analyzedFiles: result.analyzedFiles,
        originalInput: input,
        analyzedFileContents: result.analyzedFileContents,
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Ocurrió un error inesperado al generar el análisis.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToQueue = () => {
    if (!queueInput.trim()) return;

    const urls = queueInput
      .split(/[\n,\s]+/)
      .map((u) => u.trim())
      .filter(
        (u) =>
          u.length > 0 &&
          (u.startsWith('http://') || u.startsWith('https://') || u.includes('github.com'))
      );

    if (urls.length === 0) {
      setError('No se encontraron URLs válidas de GitHub en la entrada.');
      return;
    }

    const newItems: QueueItem[] = urls.map((url) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
      url,
      status: 'idle',
    }));

    setQueue((prev) => [...prev, ...newItems]);
    setQueueInput('');
    setError(null);
  };

  const handleRemoveQueueItem = (id: string) => {
    if (isQueueRunning) return;
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearQueue = () => {
    if (isQueueRunning) return;
    setQueue([]);
  };

  const handleRunQueue = async () => {
    if (queue.length === 0) return;
    setIsQueueRunning(true);
    setLoading(true);
    setError(null);

    let currentQueue = [...queue];

    for (let i = 0; i < currentQueue.length; i++) {
      const item = currentQueue[i];
      if (item.status === 'completed') continue;

      currentQueue = currentQueue.map((q, idx) =>
        idx === i ? { ...q, status: 'processing' as const, error: undefined } : q
      );
      setQueue(currentQueue);
      setSteps([]);

      try {
        const result = await runAnalysisForUrl(item.url, (step) => {
          setSteps((prev) => [...prev, step]);
        });

        const saved = saveToHistory({
          repoName: result.repoName,
          inputType: 'url',
          mode,
          reportText: result.reportText,
          analyzedFiles: result.analyzedFiles,
          originalInput: item.url,
          analyzedFileContents: result.analyzedFileContents,
        });

        setReport(result.reportText);
        setAnalyzedFiles(result.analyzedFiles);
        setAnalyzedFileContents(result.analyzedFileContents);

        currentQueue = currentQueue.map((q, idx) =>
          idx === i ? { ...q, status: 'completed' as const, reportId: saved.id } : q
        );
        setQueue(currentQueue);
      } catch (err: any) {
        console.error(`Error al analizar ${item.url}:`, err);
        currentQueue = currentQueue.map((q, idx) =>
          idx === i
            ? { ...q, status: 'failed' as const, error: err.message || 'Error inesperado en el análisis' }
            : q
        );
        setQueue(currentQueue);
      }
    }

    setIsQueueRunning(false);
    setLoading(false);
  };

  const handleSelectQueueReport = (item: QueueItem) => {
    if (item.status === 'completed' && item.reportId) {
      const found = history.find((h) => h.id === item.reportId);
      if (found) handleSelectReport(found);
    }
  };

  return (
    <PageLayout>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <AnalysisControls
          inputType={inputType}
          onInputTypeChange={setInputType}
          input={input}
          onInputChange={setInput}
          githubToken={githubToken}
          onGithubTokenChange={setGithubToken}
          modelName={modelName}
          onModelChange={setModelName}
          mode={mode}
          onModeChange={setMode}
          loading={loading}
          error={error}
          onAnalyze={handleAnalyze}
          queue={queue}
          queueInput={queueInput}
          isQueueRunning={isQueueRunning}
          onQueueInputChange={setQueueInput}
          onAddToQueue={handleAddToQueue}
          onRemoveQueueItem={handleRemoveQueueItem}
          onClearQueue={handleClearQueue}
          onRunQueue={handleRunQueue}
          onSelectQueueReport={handleSelectQueueReport}
          history={history}
          activeHistoryId={activeHistoryId}
          onSelectReport={handleSelectReport}
          onClearHistory={handleClearHistory}
        />

        <AnalysisResult
          report={report}
          loading={loading}
          steps={steps}
          analyzedFiles={analyzedFiles}
          analyzedFileContents={analyzedFileContents}
          inputType={inputType}
          input={input}
        />
      </div>
    </PageLayout>
  );
}
