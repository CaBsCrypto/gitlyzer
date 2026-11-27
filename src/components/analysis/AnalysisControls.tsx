import { AlertTriangle, Loader2, Zap } from 'lucide-react';
import RepoInput from './RepoInput';
import ModelSelector from './ModelSelector';
import ModeSelector from './ModeSelector';
import { QueueItem } from './QueuePanel';
import { SavedReport } from '../ReportHistory';
import ReportHistory from '../ReportHistory';
import { MODES } from '../../constants/modes';

type ModelName = 'gemini-3.5-flash' | 'gemini-3.1-pro-preview';

interface AnalysisControlsProps {
  inputType: 'url' | 'code' | 'queue';
  onInputTypeChange: (type: 'url' | 'code' | 'queue') => void;
  input: string;
  onInputChange: (value: string) => void;
  accessCode: string;
  onAccessCodeChange: (value: string) => void;
  modelName: ModelName;
  onModelChange: (model: ModelName) => void;
  mode: string;
  onModeChange: (mode: string) => void;
  loading: boolean;
  error: string | null;
  onAnalyze: () => void;
  // Queue
  queue: QueueItem[];
  queueInput: string;
  isQueueRunning: boolean;
  onQueueInputChange: (value: string) => void;
  onAddToQueue: () => void;
  onRemoveQueueItem: (id: string) => void;
  onClearQueue: () => void;
  onRunQueue: () => void;
  onSelectQueueReport: (item: QueueItem) => void;
  // History
  history: SavedReport[];
  activeHistoryId: string | null;
  onSelectReport: (report: SavedReport) => void;
  onClearHistory: () => void;
}

export default function AnalysisControls({
  inputType,
  onInputTypeChange,
  input,
  onInputChange,
  accessCode,
  onAccessCodeChange,
  modelName,
  onModelChange,
  mode,
  onModeChange,
  loading,
  error,
  onAnalyze,
  queue,
  queueInput,
  isQueueRunning,
  onQueueInputChange,
  onAddToQueue,
  onRemoveQueueItem,
  onClearQueue,
  onRunQueue,
  onSelectQueueReport,
  history,
  activeHistoryId,
  onSelectReport,
  onClearHistory,
}: AnalysisControlsProps) {
  return (
    <div className="lg:col-span-4 space-y-6">
      <RepoInput
        inputType={inputType}
        onInputTypeChange={onInputTypeChange}
        input={input}
        onInputChange={onInputChange}
        queue={queue}
        queueInput={queueInput}
        isQueueRunning={isQueueRunning}
        loading={loading}
        onQueueInputChange={onQueueInputChange}
        onAddToQueue={onAddToQueue}
        onRemoveQueueItem={onRemoveQueueItem}
        onClearQueue={onClearQueue}
        onRunQueue={onRunQueue}
        onSelectQueueReport={onSelectQueueReport}
      />

      <label className="block text-sm text-zinc-300">
        Código de acceso del piloto
        <input type="password" autoComplete="off" value={accessCode}
          onChange={(event) => onAccessCodeChange(event.target.value)}
          className="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2"
        />
      </label>
      <p className="text-xs text-zinc-400">Solo repos públicos o fragmentos sintéticos. La muestra se envía a Gemini. El historial nuevo solo dura esta sesión.</p>
      <ModelSelector modelName={modelName} onModelChange={onModelChange} />

      <ModeSelector modes={MODES} selectedMode={mode} onModeChange={onModeChange} />

      {inputType !== 'queue' && (
        <button
          onClick={onAnalyze}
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
        onSelectReport={onSelectReport}
        onClearHistory={onClearHistory}
      />
    </div>
  );
}
