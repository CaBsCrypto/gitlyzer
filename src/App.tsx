import { useState } from 'react';
import ReportHistory, { SavedReport } from './components/ReportHistory';
import PageLayout from './components/layout/PageLayout';
import AnalysisControls from './components/analysis/AnalysisControls';
import AnalysisResult from './components/analysis/AnalysisResult';
import { QueueItem } from './components/analysis/QueuePanel';
import { parseTarget } from '../server/analysis-contract.mjs';
import { reportMarkdown, requestAnalysis } from './utils/analysis-api';

type ModelName = 'gemini-3.5-flash' | 'gemini-3.1-pro-preview';

export default function App() {
  const [inputType, setInputType] = useState<'url' | 'code' | 'queue'>('url');
  const [input, setInput] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [currentRepoName, setCurrentRepoName] = useState('Gitlyzer');
  const [mode, setMode] = useState('--full');
  const [modelName, setModelName] = useState<ModelName>('gemini-3.5-flash');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [analyzedFiles, setAnalyzedFiles] = useState<string[]>([]);

  // Queue state
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queueInput, setQueueInput] = useState('');
  const [isQueueRunning, setIsQueueRunning] = useState(false);

  const [history, setHistory] = useState<SavedReport[]>([]);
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
        (item) => item.id !== reportItem.id
      );
      const updated = [reportItem, ...filtered].slice(0, 30);
      return updated;
    });
    setActiveHistoryId(reportItem.id);
    return reportItem;
  };

  const handleSelectReport = (selected: SavedReport) => {
    setInputType(selected.inputType);
    setInput('');
    setCurrentRepoName(selected.repoName);
    setMode(selected.mode);
    setReport(selected.reportText);
    setAnalyzedFiles(selected.analyzedFiles);
    setActiveHistoryId(selected.id);
    setError(null);
    setSteps([]);
  };

  const handleClearHistory = () => {
    try { localStorage.removeItem('repo_analyst_history'); } catch { /* storage may be disabled */ }
    setHistory([]);
    setActiveHistoryId(null);
  };

  const addStep = (step: string) => {
    setSteps((prev) => [...prev, step]);
  };

  const runAnalysisForUrl = async (url: string, onStep: (step: string) => void) => {
    if (!parseTarget(url)) throw new Error('Usa la URL canónica de un repositorio público de GitHub.');
    onStep('Obteniendo una muestra pública fijada a una revisión.');
    const result = await requestAnalysis({ kind: 'public', url }, accessCode, mode, modelName);
    return { repoName: result.repoName, reportText: reportMarkdown(result), analyzedFiles: result.files.map((file) => file.path) };
  };

  const runAnalysisForCode = async (code: string, onStep: (step: string) => void) => {
    onStep('Enviando solo el fragmento sintético al analizador.');
    const result = await requestAnalysis({ kind: 'synthetic', code, confirmSynthetic: true }, accessCode, mode, modelName);
    return { repoName: result.repoName, reportText: reportMarkdown(result), analyzedFiles: result.files.map((file) => file.path) };
  };

  const handleAnalyze = async () => {
    if (loading || inputType === 'queue') return;
    if (!accessCode) { setError('Ingresa el código de acceso del piloto.'); return; }
    if (!input.trim()) {
      setError('Por favor, ingresa una URL o pega el código a analizar.');
      return;
    }

    if (inputType === 'code' && !window.confirm('Confirma que el fragmento es sintético y no contiene secretos, código privado ni datos personales. Se enviará a Gemini.')) return;
    setLoading(true);
    setError(null);
    setReport(null);
    setSteps([]);
    setAnalyzedFiles([]);

    try {
      const result =
        inputType === 'url'
          ? await runAnalysisForUrl(input, addStep)
          : await runAnalysisForCode(input, addStep);

      setCurrentRepoName(result.repoName);

      setReport(result.reportText);
      setAnalyzedFiles(result.analyzedFiles);
      addStep('✅ Análisis finalizado con éxito.');

      saveToHistory({
        repoName: result.repoName,
        inputType,
        mode,
        reportText: result.reportText,
        analyzedFiles: result.analyzedFiles,
      });
    } catch (err: any) {
      setError(err.message || 'Ocurrió un error inesperado al generar el análisis.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToQueue = () => {
    if (!queueInput.trim()) return;

    if (queue.length >= 30) { setError('La cola admite hasta 30 repositorios por sesión.'); return; }
    const urls = queueInput.split(/[\n,\s]+/).map((url) => url.trim()).filter((url) => parseTarget(url)).slice(0, 30 - queue.length);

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
    if (loading || queue.length === 0) return;
    if (!accessCode) { setError('Ingresa el código de acceso del piloto.'); return; }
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
        });

        setCurrentRepoName(result.repoName);

        setReport(result.reportText);
        setAnalyzedFiles(result.analyzedFiles);

        currentQueue = currentQueue.map((q, idx) =>
          idx === i ? { ...q, status: 'completed' as const, reportId: saved.id } : q
        );
        setQueue(currentQueue);
      } catch (err: any) {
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
          accessCode={accessCode}
          onAccessCodeChange={setAccessCode}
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
          repoName={currentRepoName}
        />
      </div>
    </PageLayout>
  );
}
