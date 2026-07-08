import { Terminal } from 'lucide-react';

export default function AppHeader() {
  return (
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
  );
}
