import { Terminal, Loader2, Code2 } from 'lucide-react';
import RepoMetricsVisualization from '../RepoMetricsVisualization';
import RepoDependencyGraph from '../RepoDependencyGraph';
import RepoRecommendations from '../RepoRecommendations';

interface AnalysisResultProps {
  report: string | null;
  loading: boolean;
  steps: string[];
  analyzedFiles: string[];
  analyzedFileContents: { path: string; content: string }[];
  inputType: 'url' | 'code' | 'queue';
  input: string;
}

export default function AnalysisResult({
  report,
  loading,
  steps,
  analyzedFiles,
  analyzedFileContents,
  inputType,
  input,
}: AnalysisResultProps) {
  const repoName =
    inputType === 'url'
      ? input.replace(/https?:\/\/github\.com\//i, '').replace(/\/$/, '')
      : 'Código Pegado';

  return (
    <div className="lg:col-span-8">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-sm h-full min-h-[600px] flex flex-col overflow-hidden">
        {/* Terminal top bar */}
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
          {/* Empty state */}
          {!report && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-4">
              <Terminal className="w-12 h-12 opacity-20" />
              <p className="text-sm font-mono text-center max-w-sm">
                Esperando objetivo para iniciar el protocolo de análisis. Selecciona el modo y proporciona el input.
              </p>
            </div>
          )}

          {/* Loading / progress steps */}
          {loading && (
            <div className="h-full flex flex-col justify-start text-emerald-500 space-y-4 font-mono text-xs">
              <div className="flex items-center gap-3 p-2 bg-emerald-500/5 border border-emerald-500/10 rounded-lg">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span className="text-sm text-emerald-300 font-semibold animate-pulse">
                  PROCESANDO PROTOCOLO DE AUDITORÍA...
                </span>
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

          {/* Report content */}
          {report && !loading && (
            <div className="space-y-6">
              <RepoMetricsVisualization reportText={report} />

              <RepoDependencyGraph files={analyzedFileContents} repoName={repoName} />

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
  );
}
