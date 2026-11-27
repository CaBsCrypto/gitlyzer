import { Github, Code2, Search, ListOrdered } from 'lucide-react';
import { cn } from '../../utils/cn';
import QueuePanel, { QueueItem } from './QueuePanel';

interface RepoInputProps {
  inputType: 'url' | 'code' | 'queue';
  onInputTypeChange: (type: 'url' | 'code' | 'queue') => void;
  input: string;
  onInputChange: (value: string) => void;
  // Queue props
  queue: QueueItem[];
  queueInput: string;
  isQueueRunning: boolean;
  loading: boolean;
  onQueueInputChange: (value: string) => void;
  onAddToQueue: () => void;
  onRemoveQueueItem: (id: string) => void;
  onClearQueue: () => void;
  onRunQueue: () => void;
  onSelectQueueReport: (item: QueueItem) => void;
}

export default function RepoInput({
  inputType,
  onInputTypeChange,
  input,
  onInputChange,
  queue,
  queueInput,
  isQueueRunning,
  loading,
  onQueueInputChange,
  onAddToQueue,
  onRemoveQueueItem,
  onClearQueue,
  onRunQueue,
  onSelectQueueReport,
}: RepoInputProps) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider mb-4 flex items-center gap-2">
        <Search className="w-4 h-4 text-zinc-400" />
        Target Definition
      </h2>

      {/* Tab switcher */}
      <div className="flex p-1 bg-zinc-950 rounded-lg mb-4 border border-zinc-800 gap-1">
        <button
          type="button"
          onClick={() => onInputTypeChange('url')}
          className={cn(
            'flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer',
            inputType === 'url'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm font-semibold'
              : 'text-zinc-500 hover:text-zinc-300'
          )}
        >
          <Github className="w-3.5 h-3.5 shrink-0" />
          <span>Individual</span>
        </button>
        <button
          type="button"
          onClick={() => onInputTypeChange('queue')}
          className={cn(
            'flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer',
            inputType === 'queue'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm font-semibold'
              : 'text-zinc-500 hover:text-zinc-300'
          )}
        >
          <ListOrdered className="w-3.5 h-3.5 shrink-0" />
          <span>Cola URLs</span>
        </button>
        <button
          type="button"
          onClick={() => onInputTypeChange('code')}
          className={cn(
            'flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer',
            inputType === 'code'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm font-semibold'
              : 'text-zinc-500 hover:text-zinc-300'
          )}
        >
          <Code2 className="w-3.5 h-3.5 shrink-0" />
          <span>Pegar Código</span>
        </button>
      </div>

      {inputType === 'queue' ? (
        <QueuePanel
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
      ) : inputType === 'url' ? (
        <div className="space-y-3">
          <input
            type="url"
            placeholder="https://github.com/user/repo"
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all"
          />


          <p className="text-[11px] text-zinc-500 font-mono leading-relaxed">
            * El informe revisa una muestra acotada de archivos de un repositorio público.
          </p>
        </div>
      ) : (
        <textarea
          placeholder="Pega un fragmento sintético, sin secretos ni datos personales..."
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          rows={8}
          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all font-mono resize-none"
        />
      )}
    </div>
  );
}
