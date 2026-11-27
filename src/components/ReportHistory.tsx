import React from 'react';
import { History, Trash2, GitFork, Code, Calendar, ChevronRight } from 'lucide-react';

export interface SavedReport {
  id: string;
  timestamp: string;
  repoName: string;
  inputType: 'url' | 'code' | 'queue';
  mode: string;
  reportText: string;
  analyzedFiles: string[];
}

interface ReportHistoryProps {
  history: SavedReport[];
  activeId: string | null;
  onSelectReport: (report: SavedReport) => void;
  onClearHistory: () => void;
}

export default function ReportHistory({
  history,
  activeId,
  onSelectReport,
  onClearHistory,
}: ReportHistoryProps) {
  if (history.length === 0) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider flex items-center gap-2">
          <History className="w-4 h-4 text-zinc-400" />
          Historial de Análisis
        </h2>
        <p className="text-xs text-zinc-500 font-mono leading-relaxed">
          El historial nuevo solo vive en esta pestaña.
        </p>
        <button type="button" onClick={onClearHistory} className="text-xs text-zinc-400 underline">Borrar historial antiguo de este navegador</button>
      </div>
    );
  }

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '--full': return 'Completo';
      case '--security': return 'Seguridad';
      case '--threat-model': return 'Amenazas';
      case '--whitehat-advisory': return 'Aviso Ético';
      case '--devops-infra': return 'DevOps/Infra';
      case '--code-quality': return 'Calidad';
      case '--market': return 'Mercado';
      case '--quick': return 'Resumen';
      default: return mode;
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-400" />
          Historial de esta sesión
        </h2>
        <button
          onClick={onClearHistory}
          className="text-zinc-500 hover:text-red-400 p-1 rounded transition-colors cursor-pointer"
          title="Borrar historial"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2">
        {history.map((item) => {
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectReport(item)}
              className={`w-full text-left p-3 rounded-lg border transition-all duration-150 flex items-start gap-2.5 cursor-pointer ${
                isActive
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-950 border-zinc-850 text-zinc-400 hover:bg-zinc-900 hover:border-zinc-700'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {item.inputType === 'url' ? (
                  <GitFork className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-zinc-500'}`} />
                ) : (
                  <Code className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-zinc-500'}`} />
                )}
              </div>
              
              <div className="flex-1 min-w-0 space-y-1">
                <p className={`text-xs font-semibold font-mono truncate ${isActive ? 'text-emerald-200' : 'text-zinc-200'}`}>
                  {item.repoName}
                </p>
                <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-mono">
                  <span className="flex items-center gap-1 shrink-0">
                    <Calendar className="w-3 h-3" />
                    {item.timestamp}
                  </span>
                  <span className="text-zinc-700">•</span>
                  <span className="px-1.5 py-0.25 bg-zinc-900 border border-zinc-800 rounded text-zinc-400 uppercase font-bold shrink-0">
                    {getModeLabel(item.mode)}
                  </span>
                </div>
              </div>

              <ChevronRight className={`w-3.5 h-3.5 shrink-0 self-center transition-transform ${
                isActive ? 'text-emerald-400 translate-x-0.5' : 'text-zinc-600'
              }`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
