import { ReactNode } from 'react';
import { Terminal } from 'lucide-react';

interface EmptyStateProps {
  icon?: ReactNode;
  message?: string;
}

export default function EmptyState({ icon, message }: EmptyStateProps) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-4">
      {icon ?? <Terminal className="w-12 h-12 opacity-20" />}
      {message && (
        <p className="text-sm font-mono text-center max-w-sm">{message}</p>
      )}
    </div>
  );
}
