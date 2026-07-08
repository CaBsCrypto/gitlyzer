import { useState, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Github, Code2, Shield, Activity, Search, Zap, FileText, AlertTriangle, Loader2, BarChart3, Terminal, Brain, Lock, Server, AlertCircle, Play, Square, Trash2, Plus, ListOrdered, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import RepoMetricsVisualization from './components/RepoMetricsVisualization';
import RepoRecommendations from './components/RepoRecommendations';
import ReportHistory, { SavedReport } from './components/ReportHistory';
import RepoDependencyGraph from './components/RepoDependencyGraph';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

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

const MODES = [
  { id: '--full', label: 'Reporte Completo', icon: FileText, desc: 'Análisis exhaustivo de todas las áreas' },
  { id: '--security', label: 'Solo Seguridad', icon: Shield, desc: 'Foco en vulnerabilidades y OWASP' },
  { id: '--threat-model', label: 'Modelado de Amenazas', icon: Lock, desc: 'Límites de confianza (Trust Boundaries) y vectores STRIDE' },
  { id: '--whitehat-advisory', label: 'Aviso Hacker Ético', icon: AlertCircle, desc: 'Responsible Disclosure listo para reportar a la empresa' },
  { id: '--devops-infra', label: 'DevOps e Infraestructura', icon: Server, desc: 'Docker, CI/CD, dependencias y variables de entorno' },
  { id: '--code-quality', label: 'Calidad de Código', icon: Code2, desc: 'Deuda técnica, arquitectura y legibilidad' },
  { id: '--market', label: 'Mercado y Producto', icon: BarChart3, desc: 'Casos de uso, competidores y monetización' },
  { id: '--quick', label: 'Resumen Ejecutivo', icon: Zap, desc: 'Síntesis rápida en 5 puntos clave' },
];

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

interface QueueItem {
  id: string;
  url: string;
  status: 'idle' | 'processing' | 'completed' | 'failed';
  error?: string;
  reportId?: string;
}

export default function App() {
  const [inputType, setInputType] = useState<'url' | 'code' | 'queue'>('url');
  const [input, setInput] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [mode, setMode] = useState('--full');
  const [modelName, setModelName] = useState<'gemini-3.5-flash' | 'gemini-3.1-pro-preview'>('gemini-3.5-flash');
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
  const [currentQueueIndex, setCurrentQueueIndex] = useState<number | null>(null);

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
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
    };

    setHistory(prev => {
      const filtered = prev.filter(item => !(item.repoName === reportItem.repoName && item.mode === reportItem.mode));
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

  const parseGitHubUrl = (url: string) => {
    try {
      const cleanUrl = url.trim().replace(/\/$/, "");
      const match = cleanUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
      if (!match) return null;
      return {
        owner: match[1],
        repo: match[2].replace(/\.git$/, "")
      };
    } catch (e) {
      return null;
    }
  };

  const addStep = (step: string) => {
    setSteps((prev) => [...prev, step]);
  };

  const runAnalysisForUrl = async (url: string, onStep: (step: string) => void) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('La API Key de Gemini no está configurada.');
    }

    const ai = new GoogleGenAI({ apiKey });
    let contextData = '';
    const repoInfo = parseGitHubUrl(url);
    if (!repoInfo) {
      throw new Error('Formato de URL de GitHub no válido. Use: https://github.com/owner/repo');
    }

    const targetName = `${repoInfo.owner}/${repoInfo.repo}`;
    onStep(`🔍 Identificando repositorio: ${targetName}`);

    const headers: HeadersInit = {
      'Accept': 'application/vnd.github.v3+json'
    };
    if (githubToken.trim()) {
      headers['Authorization'] = `token ${githubToken.trim()}`;
      onStep('🔐 Usando token de autenticación de GitHub para bypass de límites...');
    }

    // Get Repo Data (default branch)
    onStep('📡 Conectando con la API de GitHub...');
    const repoRes = await fetch(`https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`, { headers });
    if (!repoRes.ok) {
      if (repoRes.status === 403) {
        throw new Error('Límite de peticiones de GitHub API alcanzado o repositorio privado. Por favor, configura tu Token de GitHub.');
      }
      throw new Error(`No se pudo encontrar el repositorio en GitHub (¿Es privado o no existe?).`);
    }
    const repoData = await repoRes.json();
    const branch = repoData.default_branch || 'main';
    onStep(`🌿 Rama por defecto detectada: ${branch}`);

    // Fetch recursive tree
    onStep('🌲 Descargando árbol de archivos del repositorio...');
    const treeRes = await fetch(`https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/git/trees/${branch}?recursive=1`, { headers });
    if (!treeRes.ok) {
      throw new Error('No se pudo descargar la estructura de archivos.');
    }
    const treeData = await treeRes.json();
    const files: GitHubFile[] = treeData.tree || [];
    onStep(`📦 Estructura de archivos obtenida: ${files.length} elementos`);

    // Filter out undesirable folders/files
    const filteredFiles = files.filter(f => 
      f.type === 'blob' && 
      !f.path.includes('node_modules/') && 
      !f.path.includes('.git/') && 
      !f.path.includes('dist/') && 
      !f.path.includes('.next/') && 
      !f.path.includes('build/')
    );

    // Map and select important config files
    const configFiles = filteredFiles.filter(f => 
      IMPORTANT_FILE_PATTERNS.some(pattern => pattern.test(f.path))
    ).slice(0, 6);

    // Select key source files, prioritizing folders like src, lib, app, bin
    const prioritizedSourceFiles = filteredFiles.filter(f => {
      const isSource = SOURCE_PATTERNS.some(pattern => pattern.test(f.path));
      const isConfig = IMPORTANT_FILE_PATTERNS.some(pattern => pattern.test(f.path));
      return isSource && !isConfig;
    });

    // Sort to prioritize paths containing 'src/', 'lib/', 'app/', 'services/', 'controllers/'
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
            {
              headers: {
                ...headers,
                'Accept': 'application/vnd.github.v3.raw'
              }
            }
          );
        } else {
          fileRes = await fetch(`https://raw.githubusercontent.com/${repoInfo.owner}/${repoInfo.repo}/${branch}/${file.path}`);
        }
        
        if (fileRes.ok) {
          const text = await fileRes.text();
          fetchedContents.push({
            path: file.path,
            content: text.length > 10000 ? text.substring(0, 10000) + '\n... [CONTENIDO TRUNCADO POR TAMAÑO]' : text
          });
        }
      } catch (e) {
        console.warn(`No se pudo descargar ${file.path}`);
      }
    }

    const filesForHistory = fetchedContents.map(fc => fc.path);
    const finalFileContents = fetchedContents;

    // Construct context for Gemini
    contextData = `REPOSITORIO: ${targetName}
RAMA DEFAULT: ${branch}

ESTRUCTURA COMPLETA DE ARCHIVOS DEL REPOSITORIO:
${filteredFiles.map(f => f.path).join('\n')}

CONTENIDO DETALLADO DE LOS ARCHIVOS SELECCIONADOS:
${fetchedContents.map(fc => `--- INICIO ARCHIVO: ${fc.path} ---\n${fc.content}\n--- FIN ARCHIVO: ${fc.path} ---`).join('\n\n')}
`;

    onStep(`🧠 Procesando datos con el Analista de Software de Inteligencia Artificial (${modelName === 'gemini-3.1-pro-preview' ? 'Gemini Pro' : 'Gemini 3.5 Flash'})...`);
    
    const prompt = `Modo de análisis solicitado: ${mode}

Objetivo a analizar:
${contextData}

Por favor, genera el reporte siguiendo estrictamente el formato y las reglas de comportamiento definidas en tus instrucciones de sistema. Identifica las dependencias, la arquitectura, los problemas de calidad de código y las fallas de seguridad a partir de la estructura y contenido suministrados.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 0.2,
        },
      });
    } catch (genError: any) {
      const errorStr = (JSON.stringify(genError).toLowerCase() + ' ' + String(genError.message).toLowerCase());
      const isPermissionError = errorStr.includes('permission') || errorStr.includes('403') || errorStr.includes('denied');
      
      if (modelName === 'gemini-3.1-pro-preview' && isPermissionError) {
        onStep('⚠️ Error de permisos con el modelo Pro (403 PERMISSION_DENIED).');
        onStep('🔄 Reintentando automáticamente con el modelo estándar ultra rápido (Gemini 3.5 Flash)...');
        
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_PROMPT,
            temperature: 0.2,
          },
        });
      } else {
        throw genError;
      }
    }

    const responseText = response.text || 'No se pudo generar el reporte.';
    return {
      repoName: targetName,
      reportText: responseText,
      analyzedFiles: filesForHistory,
      analyzedFileContents: finalFileContents
    };
  };

  const runAnalysisForCode = async (code: string, onStep: (step: string) => void) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('La API Key de Gemini no está configurada.');
    }

    const ai = new GoogleGenAI({ apiKey });
    onStep('📝 Leyendo código/contexto proporcionado manualmente...');
    const filesForHistory = ['Texto de código pegado directamente'];
    const finalFileContents = [{ path: 'manual_code_paste.txt', content: code }];

    onStep(`🧠 Procesando datos con el Analista de Software de Inteligencia Artificial (${modelName === 'gemini-3.1-pro-preview' ? 'Gemini Pro' : 'Gemini 3.5 Flash'})...`);
    
    const prompt = `Modo de análisis solicitado: ${mode}

Objetivo a analizar:
${code}

Por favor, genera el reporte siguiendo estrictamente el formato y las reglas de comportamiento definidas en tus instrucciones de sistema. Identifica las dependencias, la arquitectura, los problemas de calidad de código y las fallas de seguridad a partir de la estructura y contenido suministrados.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 0.2,
        },
      });
    } catch (genError: any) {
      const errorStr = (JSON.stringify(genError).toLowerCase() + ' ' + String(genError.message).toLowerCase());
      const isPermissionError = errorStr.includes('permission') || errorStr.includes('403') || errorStr.includes('denied');
      
      if (modelName === 'gemini-3.1-pro-preview' && isPermissionError) {
        onStep('⚠️ Error de permisos con el modelo Pro (403 PERMISSION_DENIED).');
        onStep('🔄 Reintentando automáticamente con el modelo estándar ultra rápido (Gemini 3.5 Flash)...');
        
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_PROMPT,
            temperature: 0.2,
          },
        });
      } else {
        throw genError;
      }
    }

    const responseText = response.text || 'No se pudo generar el reporte.';
    return {
      repoName: code.trim().split('\n')[0].substring(0, 40) || 'Código Pegado',
      reportText: responseText,
      analyzedFiles: filesForHistory,
      analyzedFileContents: finalFileContents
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
      let result;
      if (inputType === 'url') {
        result = await runAnalysisForUrl(input, addStep);
      } else {
        result = await runAnalysisForCode(input, addStep);
      }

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
    
    // Split by lines, commas, or spaces
    const urls = queueInput
      .split(/[\n,\s]+/)
      .map(u => u.trim())
      .filter(u => u.length > 0 && (u.startsWith('http://') || u.startsWith('https://') || u.includes('github.com')));

    if (urls.length === 0) {
      setError('No se encontraron URLs válidas de GitHub en la entrada.');
      return;
    }

    const newItems: QueueItem[] = urls.map(url => ({
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
      url,
      status: 'idle',
    }));

    setQueue(prev => [...prev, ...newItems]);
    setQueueInput('');
    setError(null);
  };

  const handleRemoveQueueItem = (id: string) => {
    if (isQueueRunning) return;
    setQueue(prev => prev.filter(item => item.id !== id));
  };

  const handleClearQueue = () => {
    if (isQueueRunning) return;
    setQueue([]);
    setCurrentQueueIndex(null);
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

      setCurrentQueueIndex(i);
      currentQueue = currentQueue.map((q, idx) => idx === i ? { ...q, status: 'processing', error: undefined } : q);
      setQueue(currentQueue);
      setSteps([]);

      try {
        const result = await runAnalysisForUrl(item.url, (step) => {
          setSteps(prev => [...prev, step]);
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

        currentQueue = currentQueue.map((q, idx) => idx === i ? { ...q, status: 'completed', reportId: saved.id } : q);
        setQueue(currentQueue);
      } catch (err: any) {
        console.error(`Error al analizar ${item.url}:`, err);
        const errMsg = err.message || 'Error inesperado en el análisis';
        
        currentQueue = currentQueue.map((q, idx) => idx === i ? { ...q, status: 'failed', error: errMsg } : q);
        setQueue(currentQueue);
      }
    }

    setIsQueueRunning(false);
    setLoading(false);
    setCurrentQueueIndex(null);
  };

  const handleSelectQueueReport = (item: QueueItem) => {
    if (item.status === 'completed' && item.reportId) {
      const found = history.find(h => h.id === item.reportId);
      if (found) {
        handleSelectReport(found);
      }
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-300 font-sans selection:bg-emerald-500/30">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <Terminal className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-zinc-100 font-semibold tracking-tight">GitHub Repo Analyst</h1>
              <p className="text-xs text-zinc-500 font-mono">v1.1.0 // LIVE GITHUB AUDITOR & SECURITY INTEGRATION</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm font-mono text-zinc-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              SYSTEM ONLINE
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Controls */}
          <div className="lg:col-span-4 space-y-6">
            {/* Input Section */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Search className="w-4 h-4 text-zinc-400" />
                Target Definition
              </h2>
              
              <div className="flex p-1 bg-zinc-950 rounded-lg mb-4 border border-zinc-800 gap-1">
                <button
                  type="button"
                  onClick={() => setInputType('url')}
                  className={cn(
                    "flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer",
                    inputType === 'url' ? "bg-zinc-800 text-zinc-100 shadow-sm font-semibold" : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  <Github className="w-3.5 h-3.5 shrink-0" />
                  <span>Individual</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputType('queue')}
                  className={cn(
                    "flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer",
                    inputType === 'queue' ? "bg-zinc-800 text-zinc-100 shadow-sm font-semibold" : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  <ListOrdered className="w-3.5 h-3.5 shrink-0" />
                  <span>Cola URLs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputType('code')}
                  className={cn(
                    "flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer",
                    inputType === 'code' ? "bg-zinc-800 text-zinc-100 shadow-sm font-semibold" : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  <Code2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Pegar Código</span>
                </button>
              </div>

              {inputType === 'queue' ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block font-bold">
                      URLs de GitHub para procesar
                    </label>
                    <textarea
                      placeholder="Pega las URLs de GitHub aquí (una por línea o separadas por espacios)&#10;Ejemplo:&#10;https://github.com/user/repo-1&#10;https://github.com/user/repo-2"
                      value={queueInput}
                      onChange={(e) => setQueueInput(e.target.value)}
                      rows={4}
                      disabled={isQueueRunning}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all font-mono resize-none text-left"
                    />
                    <button
                      type="button"
                      onClick={handleAddToQueue}
                      disabled={isQueueRunning || !queueInput.trim()}
                      className="w-full bg-zinc-800 hover:bg-zinc-750 text-zinc-200 hover:text-zinc-100 text-xs font-medium py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-2 border border-zinc-750 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      Añadir a la Cola
                    </button>
                  </div>

                  <div className="p-3 bg-zinc-950/50 border border-zinc-850 rounded-lg space-y-1.5">
                    <label className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block font-bold">
                      Personal Access Token (Opcional)
                    </label>
                    <input
                      type="password"
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      value={githubToken}
                      onChange={(e) => setGithubToken(e.target.value)}
                      disabled={isQueueRunning}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-300 placeholder:text-zinc-700 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all font-mono"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">
                        Cola de Repositorios ({queue.length})
                      </span>
                      {queue.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearQueue}
                          disabled={isQueueRunning}
                          className="text-[10px] text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 cursor-pointer font-mono uppercase tracking-wider disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          Limpiar Cola
                        </button>
                      )}
                    </div>

                    {queue.length === 0 ? (
                      <div className="text-center py-6 px-4 bg-zinc-950/40 border border-dashed border-zinc-800 rounded-lg text-zinc-500 text-xs font-mono">
                        La cola está vacía. Añade URLs de GitHub arriba para analizarlas de forma secuencial.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-[220px] overflow-auto pr-1">
                        {queue.map((item, idx) => {
                          const isProcessing = item.status === 'processing';
                          const isCompleted = item.status === 'completed';
                          const isFailed = item.status === 'failed';
                          const isIdle = item.status === 'idle';

                          const repoParts = parseGitHubUrl(item.url);
                          const displayTitle = repoParts ? `${repoParts.owner}/${repoParts.repo}` : item.url;

                          return (
                            <div
                              key={item.id}
                              onClick={() => isCompleted && handleSelectQueueReport(item)}
                              className={cn(
                                "flex items-center justify-between p-2 rounded-lg border text-xs transition-all",
                                isProcessing && "bg-emerald-500/5 border-emerald-500/30 text-emerald-300 ring-1 ring-emerald-500/20",
                                isCompleted && "bg-zinc-950/60 border-zinc-850 text-zinc-300 hover:border-emerald-500/40 cursor-pointer hover:bg-zinc-900/40",
                                isFailed && "bg-red-500/5 border-red-500/20 text-red-400",
                                isIdle && "bg-zinc-950/30 border-zinc-850 text-zinc-400"
                              )}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span className="font-mono text-[9px] text-zinc-600 shrink-0 w-4">
                                  #{idx + 1}
                                </span>
                                <div className="truncate min-w-0 flex-1">
                                  <p className="font-medium truncate font-mono text-[11px]">{displayTitle}</p>
                                  {isFailed && item.error && (
                                    <p className="text-[10px] text-red-500 font-mono mt-0.5 truncate">{item.error}</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                {isProcessing && (
                                  <span className="flex items-center gap-1 text-[9px] text-emerald-400 font-mono animate-pulse bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                    analizando...
                                  </span>
                                )}
                                {isCompleted && (
                                  <span className="flex items-center gap-1 text-[9px] text-emerald-500 font-mono bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                    listo
                                  </span>
                                )}
                                {isFailed && (
                                  <span className="flex items-center gap-1 text-[9px] text-red-500 font-mono bg-red-500/10 px-1.5 py-0.5 rounded">
                                    <XCircle className="w-3 h-3 text-red-500" />
                                    falló
                                  </span>
                                )}
                                {isIdle && (
                                  <span className="text-[9px] text-zinc-500 font-mono bg-zinc-800/50 px-1.5 py-0.5 rounded">
                                    espera
                                  </span>
                                )}

                                {!isQueueRunning && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveQueueItem(item.id);
                                    }}
                                    className="text-zinc-600 hover:text-red-400 p-0.5 rounded transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {queue.length > 0 && (
                    <button
                      type="button"
                      onClick={handleRunQueue}
                      disabled={loading || isQueueRunning || !queue.some(item => item.status !== 'completed')}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 px-3 rounded-lg shadow-md shadow-emerald-900/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer mt-1"
                    >
                      {isQueueRunning ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Procesando Cola... ({queue.filter(q => q.status === 'completed').length}/{queue.length})
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current text-zinc-100" />
                          Procesar Cola Secuencialmente
                        </>
                      )}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {inputType === 'url' ? (
                    <div className="space-y-3">
                      <input
                        type="url"
                        placeholder="https://github.com/user/repo"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all"
                      />
                      
                      <div className="p-3 bg-zinc-950/50 border border-zinc-850 rounded-lg space-y-1.5">
                        <label className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block font-bold">
                          Personal Access Token (Opcional)
                        </label>
                        <input
                          type="password"
                          placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                          value={githubToken}
                          onChange={(e) => setGithubToken(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-300 placeholder:text-zinc-700 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all font-mono"
                        />
                        <p className="text-[9px] text-zinc-600 font-mono leading-normal">
                          🔒 Permite analizar repositorios <strong>privados</strong> y sube el límite de tasa de la API de GitHub de 60/hr a <strong>5,000/hr</strong>. Solo se procesa localmente en tu navegador.
                        </p>
                      </div>

                      <p className="text-[11px] text-zinc-500 font-mono leading-relaxed">
                        * El analizador descargará recursivamente la estructura de archivos y los archivos de dependencias más importantes para realizar el informe técnico.
                      </p>
                    </div>
                  ) : (
                    <textarea
                      placeholder="Pega aquí fragmentos de código, package.json, o estructura del proyecto..."
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      rows={8}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all font-mono resize-none"
                    />
                  )}
                </>
              )}
            </div>

            {/* Model Selection */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Brain className="w-4 h-4 text-zinc-400" />
                AI Model Engine
              </h2>
              <div className="flex gap-2 p-1 bg-zinc-950 rounded-lg border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setModelName('gemini-3.5-flash')}
                  className={cn(
                    "flex-1 py-1.5 text-xs font-medium rounded-md transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer",
                    modelName === 'gemini-3.5-flash' ? "bg-zinc-800 text-emerald-400 font-semibold" : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  <span>Gemini 3.5 Flash</span>
                  <span className="text-[9px] opacity-65 font-mono">(Estándar - Gratis)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModelName('gemini-3.1-pro-preview')}
                  className={cn(
                    "flex-1 py-1.5 text-xs font-medium rounded-md transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer",
                    modelName === 'gemini-3.1-pro-preview' ? "bg-zinc-800 text-amber-400 font-semibold" : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  <span>Gemini Pro</span>
                  <span className="text-[9px] opacity-65 font-mono">(Avanzado - Pago)</span>
                </button>
              </div>
              <p className="text-[10px] text-zinc-500 font-mono mt-2 leading-relaxed">
                {modelName === 'gemini-3.5-flash' 
                  ? "✓ Recomendado: Modelo público/gratuito. Extremadamente rápido y disponible para todos los usuarios." 
                  : "⚠ Nota: Requiere API Key con plan de pago en Google AI Studio. Si falla por falta de permisos, la aplicación reintentará automáticamente con Flash."}
              </p>
            </div>

            {/* Mode Selection */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-zinc-400" />
                Analysis Mode
              </h2>
              <div className="space-y-2">
                {MODES.map((m) => {
                  const Icon = m.icon;
                  const isActive = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setMode(m.id)}
                      className={cn(
                        "w-full flex items-start gap-3 p-3 rounded-lg border text-left transition-all",
                        isActive 
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" 
                          : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-800/50"
                      )}
                    >
                      <Icon className={cn("w-5 h-5 mt-0.5", isActive ? "text-emerald-400" : "text-zinc-500")} />
                      <div>
                        <div className={cn("text-sm font-medium", isActive ? "text-emerald-300" : "text-zinc-300")}>
                          {m.label} <span className="text-xs font-mono opacity-60 ml-1">{m.id}</span>
                        </div>
                        <div className="text-xs mt-0.5 opacity-70">{m.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Button */}
            {inputType !== 'queue' && (
              <button
                onClick={handleAnalyze}
                disabled={loading || !input.trim()}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-3 px-4 rounded-xl shadow-lg shadow-emerald-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Analizando Objetivo...
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    Ejecutar Análisis
                  </>
                )}
              </button>
            )}

            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400 text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            <ReportHistory
              history={history}
              activeId={activeHistoryId}
              onSelectReport={handleSelectReport}
              onClearHistory={handleClearHistory}
            />
          </div>

          {/* Right Column: Output */}
          <div className="lg:col-span-8">
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-sm h-full min-h-[600px] flex flex-col overflow-hidden">
              <div className="h-12 border-b border-zinc-800 bg-zinc-950/50 flex items-center px-4 justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-zinc-700"></div>
                    <div className="w-3 h-3 rounded-full bg-zinc-700"></div>
                    <div className="w-3 h-3 rounded-full bg-zinc-700"></div>
                  </div>
                  <span className="ml-2 text-xs font-mono text-zinc-500">analysis_report.txt</span>
                </div>
                {report && (
                  <span className="text-xs font-mono text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded">
                    ANALYSIS COMPLETE
                  </span>
                )}
              </div>
              
              <div className="flex-1 p-6 overflow-auto bg-[#0a0a0a]">
                {!report && !loading && (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-4">
                    <Terminal className="w-12 h-12 opacity-20" />
                    <p className="text-sm font-mono text-center max-w-sm">
                      Esperando objetivo para iniciar el protocolo de análisis. Selecciona el modo y proporciona el input.
                    </p>
                  </div>
                )}
                
                {loading && (
                  <div className="h-full flex flex-col justify-start text-emerald-500 space-y-4 font-mono text-xs">
                    <div className="flex items-center gap-3 p-2 bg-emerald-500/5 border border-emerald-500/10 rounded-lg">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                      <span className="text-sm text-emerald-300 font-semibold animate-pulse">PROCESANDO PROTOCOLO DE AUDITORÍA...</span>
                    </div>
                    
                    <div className="space-y-2 border-l border-emerald-500/20 pl-4 py-2 text-zinc-400">
                      {steps.map((step, idx) => (
                        <div key={idx} className="flex items-center gap-2 animate-fade-in">
                          <span className="text-emerald-500">›</span>
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {report && !loading && (
                  <div className="space-y-6">
                    {/* Visual Charts Dashboard of Scores & Metrics */}
                    <RepoMetricsVisualization reportText={report} />

                    {/* Interactive D3 Dependency Graph (NPM / Source Modules topology) */}
                    <RepoDependencyGraph 
                      files={analyzedFileContents} 
                      repoName={inputType === 'url' ? (input.replace(/https?:\/\/github\.com\//i, '').replace(/\/$/, '')) : 'Código Pegado'} 
                    />

                    {/* Interactive Action Plan & Hardening Recommendations (White Hat / Priorities Matrix) */}
                    <RepoRecommendations reportText={report} />

                    {analyzedFiles.length > 0 && (
                      <div className="p-4 bg-zinc-950 border border-zinc-850 rounded-lg">
                        <div className="text-xs font-semibold text-emerald-400 mb-2 uppercase tracking-wider font-mono flex items-center gap-1.5">
                          <Code2 className="w-4 h-4" />
                          Archivos Analizados en Profundidad ({analyzedFiles.length}):
                        </div>
                        <ul className="text-xs font-mono text-zinc-400 space-y-1 list-none">
                          {analyzedFiles.map((file, idx) => (
                            <li key={idx} className="flex items-center gap-2 truncate">
                              <span className="text-emerald-500">✓</span>
                              <span className="truncate">{file}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="font-mono text-[13px] leading-relaxed text-zinc-300 whitespace-pre-wrap">
                      {report}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}

