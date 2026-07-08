import { Brain } from 'lucide-react';
import { cn } from '../../utils/cn';

type ModelName = 'gemini-3.5-flash' | 'gemini-3.1-pro-preview';

interface ModelSelectorProps {
  modelName: ModelName;
  onModelChange: (model: ModelName) => void;
}

export default function ModelSelector({ modelName, onModelChange }: ModelSelectorProps) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider mb-4 flex items-center gap-2">
        <Brain className="w-4 h-4 text-zinc-400" />
        AI Model Engine
      </h2>
      <div className="flex gap-2 p-1 bg-zinc-950 rounded-lg border border-zinc-800">
        <button
          type="button"
          onClick={() => onModelChange('gemini-3.5-flash')}
          className={cn(
            'flex-1 py-1.5 text-xs font-medium rounded-md transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer',
            modelName === 'gemini-3.5-flash'
              ? 'bg-zinc-800 text-emerald-400 font-semibold'
              : 'text-zinc-500 hover:text-zinc-300'
          )}
        >
          <span>Gemini 3.5 Flash</span>
          <span className="text-[9px] opacity-65 font-mono">(Estándar - Gratis)</span>
        </button>
        <button
          type="button"
          onClick={() => onModelChange('gemini-3.1-pro-preview')}
          className={cn(
            'flex-1 py-1.5 text-xs font-medium rounded-md transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer',
            modelName === 'gemini-3.1-pro-preview'
              ? 'bg-zinc-800 text-amber-400 font-semibold'
              : 'text-zinc-500 hover:text-zinc-300'
          )}
        >
          <span>Gemini Pro</span>
          <span className="text-[9px] opacity-65 font-mono">(Avanzado - Pago)</span>
        </button>
      </div>
      <p className="text-[10px] text-zinc-500 font-mono mt-2 leading-relaxed">
        {modelName === 'gemini-3.5-flash'
          ? '✓ Recomendado: Modelo público/gratuito. Extremadamente rápido y disponible para todos los usuarios.'
          : '⚠ Nota: Requiere API Key con plan de pago en Google AI Studio. Si falla por falta de permisos, la aplicación reintentará automáticamente con Flash.'}
      </p>
    </div>
  );
}
