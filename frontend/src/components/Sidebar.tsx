import React, { useEffect } from 'react';
import { 
  Home, 
  Upload, 
  MessageSquare, 
  Settings, 
  BarChart3, 
  X,
  Radar
} from 'lucide-react';
import { useUIStore } from '../stores/useUIStore';
import { Link, useLocation } from 'react-router-dom';
import WorkspaceSwitcher from './WorkspaceSwitcher';
import { ThemeToggleCompact } from './ThemeToggle';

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

  const isActive = (path: string) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    return location.pathname.startsWith(path);
  };

  // Responsive sidebar behavior
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setSidebarOpen(true);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);    
  }, [setSidebarOpen]);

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
        } lg:translate-x-0 lg:static lg:h-screen`}
      >
        <div className="h-full flex flex-col bg-surface border-r border-border w-64">
          {/* Header */}
          <div className="p-4 border-b border-border">
            <div className="flex items-center gap-4">
              <Radar className="h-6 w-6" />
              <h2 className="text-lg font-semibold text-text-primary">
                Feedback Radar
              </h2>

              {/* Close button (mobile) */}
              <button
                onClick={() => setSidebarOpen(false)} 
                className="lg:hidden p-2 rounded-md hover:bg-bg-secondary text-text-secondary hover:text-text-primary transition-colors"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 overflow-y-auto">
            <ul className="space-y-1">
              {navItems.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                      isActive(item.path) 
                        ? 'bg-primary-light text-primary-700 dark:text-primary-300' 
                        : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary'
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
          <div className="p-4 border-t border-border">
            {/* Theme Toggle */}
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-text-secondary">
                Theme
              </span>
              <ThemeToggleCompact />
            </div>

            {/* User Info */}
            <div className="text-center">
              <p className="text-xs text-text-tertiary">
                Feedback Radar v1.0
              </p>
              <p className="text-xs text-text-tertiary mt-1">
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
