import { Activity } from 'lucide-react';
import { ElementType } from 'react';
import { motion } from 'motion/react';
import { cn } from '../../utils/cn';

interface Mode {
  id: string;
  label: string;
  icon: ElementType;
  desc: string;
}

interface ModeSelectorProps {
  modes: Mode[];
  selectedMode: string;
  onModeChange: (mode: string) => void;
}

export default function ModeSelector({ modes, selectedMode, onModeChange }: ModeSelectorProps) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider mb-4 flex items-center gap-2">
        <Activity className="w-4 h-4 text-zinc-400" />
        Analysis Mode
      </h2>
      <div className="space-y-2">
        {modes.map((m, index) => {
          const Icon = m.icon;
          const isActive = selectedMode === m.id;
          return (
            <motion.button
              key={m.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, ease: "easeOut", delay: index * 0.05 }}
              onClick={() => onModeChange(m.id)}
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
                  {m.label}{" "}
                  <span className="text-xs font-mono opacity-60 ml-1">{m.id}</span>
                </div>
                <div className="text-xs mt-0.5 opacity-70">{m.desc}</div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
