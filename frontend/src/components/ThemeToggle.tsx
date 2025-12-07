import React from "react";
import { Moon, Sun } from "lucide-react";
import { useUIStore } from "../stores/useUIStore";

const ThemeToggle: React.FC = () => {
  const { darkMode, toggleDarkMode } = useUIStore();

  return (
    <button 
      onClick={toggleDarkMode}
      className="relative inline-flex h-10 w-20 items-center rounded-full bg-slate-300 dark:bg-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
      aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}
    >
      {/* Track */}
      <span className="sr-only">Toggle theme</span>

      {/* Thumb */}
      <span className={`inline-block h-8 w-8 transform rounded-full bg-white shadow-lg transition-transform duration-300 ease-in-out
          ${darkMode ? 'translate-x-11' : 'translate-x-1'}
        `}
      >
        {/* Icons */}
        <span className="absolute inset-0 flex items-center justify-center">
          {darkMode ? (
            <Moon className="h-5 w-5 text-slate-800" />
          ) : (
            <Sun className="h-5 w-5 text-yellow-500" />
          )}
        </span>
      </span>

      {/* Background Gradient for Visual Feedback */}
      <span className={`absolute inset-0 rounded-full transition-opacity duration-300
          ${darkMode ? 'bg-linear-to-r from-slate-800 to-slate-900 opacity-100'
            : 'bg-linear-to-r from-blue-400 to-yellow-300 opacity-0'
          }
        `}
      />
    </button>
  );
};

// Compact version for header
export const ThemeToggleCompact: React.FC = () => {
  const { darkMode, toggleDarkMode } = useUIStore();

  return (
    <button
      onClick={toggleDarkMode}
      className="p-2 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
      aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}
    >
      {darkMode ? (
        <Sun className="h-5 w-5 text-yellow-400" />
      ) : (
        <Moon className="h-5 w-5 text-slate-700" />
      )}
    </button>
  );
};

export default ThemeToggle;
