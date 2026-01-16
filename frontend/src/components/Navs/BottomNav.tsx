import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { 
  Home,
  Upload,
  MessageSquare,
  Settings,
  BarChart3,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { useUIStore } from "../../stores/useUIStore";

const BottomNav: React.FC = () => {
  const location = useLocation();
  const [visible, setVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isAtTop, setIsAtTop] = useState(true);

  const { sidebarOpen } = useUIStore();

  // Navigation items
  const navItems = [
    {
      path:'/dashboard',
      label: 'Dashboard',
      icon: Home,
    },
    {
      path: '/upload',
      label: 'Upload',
      icon: Upload,
    },
    {
      path: '/feedback',
      label: 'Feedback',
      icon: MessageSquare,
    },
    {
      path: '/analytics',
      label: 'Analytics',
      icon: BarChart3,
    },
    {
      path: '/settings',
      label: 'Settings',
      icon: Settings,
    },
  ];

  // Handle scroll behavior
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const scrollDirection = currentScrollY > lastScrollY ? 'down' : 'up';

      // Always show at top
      if (currentScrollY === 0) {
        setIsAtTop(true);
        setVisible(true);
      } else {
        setIsAtTop(false);

        // Hide on scroll down, show on scroll up
        if (scrollDirection === 'down' && currentScrollY > 100) {
          setVisible(false);
        } else if (scrollDirection === 'up') {
          setVisible(true);
        }
      }

      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [lastScrollY]);

  // Check if current path matches navigation item
  const isActive = (path: string) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    return location.pathname.startsWith(path);
  }

  // Don't show on desktop when sidebar is visible
  if (sidebarOpen) {
    return null;
  }

  return (
    <>
      <nav 
        className={`fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 transition-transform duration-300 ease-in-out ${
          visible ? 'translate-y-0' : 'translate-y-full'
        } md:hidden`}
        role="navigation"
        aria-label="Main navigation"
      >
        <div className="max-w-lg mx-auto px-4">
          <div className="flex justify-between items-center h-16">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`relative flex flex-col items-center justify-center flex-1 min-w-0 p-2 rounded-lg transition-all duration-200 ${
                    active ? 'text-primary-600 dark:text-primary-400' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-300'
                  }`}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                >
                  <div className={`p-2 rounded-full transition-colors ${
                    active ? 'bg-primary-100 dark:bg-primary-900/30' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium mt-1 truncate max-w-full">
                    {item.label}
                  </span>

                  {/* Active Indicator */}
                  {active && (
                    <div className="absolute -top-1 left-1/2 transform -translate-x-1/2 w-6 h-1 bg-primary-600 dark:bg-primary-400 rounded-full" />
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Safe area for iOS devices */}
        <div className="h-4 safe-area-bottom" />
      </nav>

      {/* Scroll indicator (floating button) */}
      {!isAtTop && !visible && (
        <button 
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="fixed bottom-20 right-4 md:hidden z-50 p-3 bg-primary-600 text-white rounded-full shadow-lg hover:bg-primary-700 transition-colors animate-bounce"
          aria-label="Scroll to top"
        >
          <ChevronUp className="h-5 w-5" />
        </button>
      )}

      {/* Show scroll indicator when at bottom */}
      {!isAtTop && visible && (
        <button 
          onClick={() => {
            window.scrollTo({
              top: document.documentElement.scrollHeight,
              behavior: 'smooth'
            });
          }}
          className="fixed bottom-24 right-4 md:hidden z-40 p-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full shadow hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
          aria-label="Scroll to bottom"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      )}
    </>
  );
};

export default BottomNav;
