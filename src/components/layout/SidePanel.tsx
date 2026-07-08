import { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface SidePanelProps {
  children: ReactNode;
  className?: string;
}

export default function SidePanel({ children, className }: SidePanelProps) {
  return (
    <div className={cn('lg:col-span-4 space-y-6', className)}>
      {children}
    </div>
  );
}
