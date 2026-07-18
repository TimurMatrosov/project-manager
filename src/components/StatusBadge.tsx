import React from 'react';
import type { TaskStatus } from '../types';

interface StatusBadgeProps {
  status: TaskStatus;
  label?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label }) => {
  const config: Record<TaskStatus, { className: string; icon: string }> = {
    'To Do': {
      className: 'status-todo',
      icon: '○',
    },
    'In Progress': {
      className: 'status-inprogress',
      icon: '◐',
    },
    'Done': {
      className: 'status-done',
      icon: '●',
    },
  };

  const current = config[status] || config['To Do'];

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${current.className}`}>
      <span className="font-mono text-[10px] leading-none">{current.icon}</span>
      {label ?? status}
    </span>
  );
};