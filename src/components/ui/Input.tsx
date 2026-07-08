import { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

const inputBase =
  'w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  className?: string;
}

export function Input({ className, ...props }: InputProps) {
  return <input className={cn(inputBase, 'py-2.5 text-sm', className)} {...props} />;
}

export function TextArea({ className, ...props }: TextAreaProps) {
  return (
    <textarea
      className={cn(inputBase, 'py-2.5 text-sm font-mono resize-none', className)}
      {...props}
    />
  );
}
