import React from 'react';
import { Link } from 'react-router-dom';
import { TaskCard } from './TaskCard';
import { EmptyState } from './EmptyState';
import type { Task } from '../types';

interface MainPageProps {
  tasks: Task[];
  onEditTask: (id: string) => void;
  onCreateProject: () => void;
  navItems: { label: string; href: string }[];
}

export const MainPage: React.FC<MainPageProps> = ({
  tasks,
  onEditTask,
  onCreateProject,
  navItems
}) => {
  const isNotEmpty = tasks.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <nav className="bg-slate-700 border-b border-elevated sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="text-white font-semibold text-base hover:text-blue-400 transition-colors">
            Project Manager
          </Link>
          <div className="flex gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="px-3 py-2 text-slate-300 hover:text-white hover:bg-slate-600 rounded-md transition-colors text-sm"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {!isNotEmpty ? (
          <EmptyState
            title="No tasks yet"
            description="Create your first task to get started with project management."
            icon={<svg className="w-12 h-12 text-slate-400 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2v6.89l4.21 1.58a1 1 0 001.42-1.42L17.71 12l3.29-3.29A1 1 0 0017.71 7H9z" /></svg>}
            actionLabel="Create Task"
            onAction={onCreateProject}
          />
        ) : (
          <div>
            <h1 className="text-2xl font-semibold text-slate-700 mb-4">All Tasks</h1>
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm text-slate-500">{tasks.length} task{tasks.length !== 1 ? 's' : ''}</span>
              <button
                onClick={onCreateProject}
                className="btn-primary text-sm"
              >
                + Add Task
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {tasks.map((task) => (
                <TaskCard key={task.id} task={task} onClick={() => onEditTask(task.id)} />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};