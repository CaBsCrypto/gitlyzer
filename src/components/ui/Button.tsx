import { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20',
    secondary:
      'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-zinc-100 border border-zinc-700',
    ghost: 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800',
    danger: 'text-red-400 hover:text-red-300',
  };

  const sizes = {
    sm: 'text-xs py-1.5 px-2.5',
    md: 'text-sm py-2 px-3',
    lg: 'text-sm py-3 px-4',
  };

  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...props}>
      {children}
    </button>
  );
}
