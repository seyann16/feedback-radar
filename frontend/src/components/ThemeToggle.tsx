import React from "react";
import { Moon, Sun } from "lucide-react";
import { useUIStore } from "../stores/useUIStore";

const ThemeToggle: React.FC = () => {
  const { darkMode, toggleDarkMode } = useUIStore();

  return (
    <button 
      onClick={toggleDarkMode}
      className="relative inline-flex h-10 w-20 items-center rounded-full bg-bg-secondary border border-border transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}
    >
      <span className="sr-only">Toggle theme</span>

      <span className={`inline-block h-8 w-10 transform rounded-full bg-surface border border-border shadow-sm transition-transform duration-300 ease-in-out flex items-center justify-center text-center
          ${darkMode ? 'translate-x-4' : 'translate-x-0'}
        `}
      >
        {darkMode ? (
          <Moon className="h-5 w-5 text-text-secondary text-center" />
        ) : (
          <Sun className="h-4 w-4 text-warning" />
        )}
      </span>
    </button>
  );
};

// Compact version for header
export const ThemeToggleCompact: React.FC = () => {
  const { darkMode, toggleDarkMode } = useUIStore();

  return (
    <button
      onClick={toggleDarkMode}
      className="p-2 rounded-md bg-bg-secondary border border-border hover:bg-bg-tertiary transition-colors"
      aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}
    >
      {darkMode ? (
        <Sun className="h-5 w-5 text-warning" />
      ) : (
        <Moon className="h-5 w-5 text-text-secondary" />
      )}
    </button>
  );
};

export default ThemeToggle;
