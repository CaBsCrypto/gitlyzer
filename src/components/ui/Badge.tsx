import { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'success' | 'error' | 'processing';
  className?: string;
}

export default function Badge({ children, variant = 'default', className }: BadgeProps) {
  const variants = {
    default: 'bg-zinc-800/50 text-zinc-500',
    success: 'bg-emerald-500/10 text-emerald-500',
    error: 'bg-red-500/10 text-red-500',
    processing: 'bg-emerald-500/10 text-emerald-400 animate-pulse',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
