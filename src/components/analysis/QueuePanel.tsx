import { Plus, Trash2, Play, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface QueueItem {
  id: string;
  url: string;
  status: 'idle' | 'processing' | 'completed' | 'failed';
  error?: string;
  reportId?: string;
}

interface QueuePanelProps {
  queue: QueueItem[];
  queueInput: string;
  isQueueRunning: boolean;
  loading: boolean;
  githubToken: string;
  onQueueInputChange: (value: string) => void;
  onGithubTokenChange: (value: string) => void;
  onAddToQueue: () => void;
  onRemoveQueueItem: (id: string) => void;
  onClearQueue: () => void;
  onRunQueue: () => void;
  onSelectQueueReport: (item: QueueItem) => void;
  parseGitHubUrl: (url: string) => { owner: string; repo: string } | null;
}

export default function QueuePanel({
  queue,
  queueInput,
  isQueueRunning,
  loading,
  githubToken,
  onQueueInputChange,
  onGithubTokenChange,
  onAddToQueue,
  onRemoveQueueItem,
  onClearQueue,
  onRunQueue,
  onSelectQueueReport,
  parseGitHubUrl,
}: QueuePanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block font-bold">
          URLs de GitHub para procesar
        </label>
        <textarea
          placeholder={"Pega las URLs de GitHub aquí (una por línea o separadas por espacios)\nEjemplo:\nhttps://github.com/user/repo-1\nhttps://github.com/user/repo-2"}
          value={queueInput}
          onChange={(e) => onQueueInputChange(e.target.value)}
          rows={4}
          disabled={isQueueRunning}
          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all font-mono resize-none text-left"
        />
        <button
          type="button"
          onClick={onAddToQueue}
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
          onChange={(e) => onGithubTokenChange(e.target.value)}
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
              onClick={onClearQueue}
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
                  onClick={() => isCompleted && onSelectQueueReport(item)}
                  className={cn(
                    'flex items-center justify-between p-2 rounded-lg border text-xs transition-all',
                    isProcessing && 'bg-emerald-500/5 border-emerald-500/30 text-emerald-300 ring-1 ring-emerald-500/20',
                    isCompleted && 'bg-zinc-950/60 border-zinc-850 text-zinc-300 hover:border-emerald-500/40 cursor-pointer hover:bg-zinc-900/40',
                    isFailed && 'bg-red-500/5 border-red-500/20 text-red-400',
                    isIdle && 'bg-zinc-950/30 border-zinc-850 text-zinc-400'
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
                          onRemoveQueueItem(item.id);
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
          onClick={onRunQueue}
          disabled={loading || isQueueRunning || !queue.some((item) => item.status !== 'completed')}
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 px-3 rounded-lg shadow-md shadow-emerald-900/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer mt-1"
        >
          {isQueueRunning ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Procesando Cola... ({queue.filter((q) => q.status === 'completed').length}/{queue.length})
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
  );
}
