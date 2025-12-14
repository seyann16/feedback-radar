import React from 'react';
import { 
  Home, 
  Upload, 
  MessageSquare, 
  Settings, 
  BarChart3, 
  X, 
  ChevronLeft, 
  ChevronRight
} from 'lucide-react';
import { useUIStore } from '../stores/useUIStore';
import { Link, useLocation } from 'react-router-dom';
import WorkspaceSwitcher from './WorkspaceSwitcher';
import ThemeToggle from './ThemeToggle';

const Sidebar: React.FC = () => {
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  const location = useLocation();

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: <Home className="h-5 w-5" /> },
    { path: '/upload', label: 'Upload CSV', icon: <Upload className="h-5 w-5" /> },
    { path: '/feedback', label: 'Feedback', icon: <MessageSquare className="h-5 w-5" /> },
    { path: '/analytics', label: 'Analytics', icon: <BarChart3 className="h-5 w-5" /> },
    { path: '/settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`fixed top-0 left-0 z-40 h-screen transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 lg:static lg:z-auto lg:h-auto lg:overflow-visible`}
      >
        <div className="h-full flex flex-col bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 w-64">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Feedback Radar
              </h2>

              {/* Close button (mobile) */}
              <button
                onClick={() => setSidebarOpen(false)} 
                className="lg:hidden p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5 text-slate-600 dark:text-slate-400" />
              </button>

              {/* Collapse button for desktop */}
              <button 
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="hidden lg:block p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
                aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              >
                {sidebarOpen ? (
                  <ChevronLeft className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                ) : (
                  <ChevronRight className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                )}
              </button>
            </div>

            {/* Workspace switcher (mobile) */}
            <div className="mt-4 lg:hidden">
              <WorkspaceSwitcher />
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 overflow-y-auto">
            <ul className="space-y-1">
              {navItems.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                      isActive(item.path) ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                    onClick={() => window.innerWidth < 1024 && setSidebarOpen(false)}
                  >
                    {item.icon}
                    <span className="font-medium">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-700">
            {/* Theme Toggle */}
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-slate-600 dark:text-slate-400">
                Theme
              </span>
              <ThemeToggle />
            </div>

            {/* User Info */}
            <div className="text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Feedback Radar v1.0
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                © {new Date().getFullYear()}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
