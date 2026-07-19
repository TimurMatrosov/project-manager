import React from 'react';
import { StatusBadge } from './StatusBadge';
import type { Task } from '../types';

interface TaskCardProps {
  task: Task;
  onClick?: () => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, onClick }) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div
      onClick={onClick}
      className="card bg-surface hover:border-slate-400 transition-colors cursor-pointer p-4 animate-fadeIn"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="task-title flex-1 min-w-0">
          {task.title}
        </h3>
        <StatusBadge status={task.status} />
      </div>

      {task.description && (
        <p className="text-sm text-slate-500 line-clamp-2 mb-3">
          {task.description}
        </p>
      )}

      <div className="flex items-center gap-3 text-xs text-slate-400 mt-auto pt-2 border-t border-elevated flex-wrap">
        {task.deadline && (
          <span className="font-mono flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            {formatDate(task.deadline)}
          </span>
        )}
        {task.assignees && task.assignees.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {task.assignees.map(assignee => (
              <span key={assignee.id} className="flex items-center gap-1" title={assignee.name}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-medium text-blue-700">
                  {assignee.name?.charAt(0)?.toUpperCase()}
                </span>
              </span>
            ))}
          </div>
        )}
        {task.comments && task.comments.length > 0 && (
          <span className="font-mono ml-auto">
            {task.comments.length} comment{task.comments.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>
    </div>
  );
};