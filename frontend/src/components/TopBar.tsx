import React, { useState } from "react";
import { Menu, Bell, Search, User, LogOut } from "lucide-react";
import { useAuthStore } from "../stores/useAuthStore";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from '../stores/useWorkspaceStore';
import { ThemeToggleCompact } from "./ThemeToggle";
import WorkspaceSwitcher from './WorkspaceSwitcher';

const TopBar: React.FC = () => {
  const { user, logout } = useAuthStore();
  const { toggleSidebar } = useUIStore();
  const { currentWorkspace } = useWorkspaceStore();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      window.location.href = '/login';
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/20 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Left Section: Menu Button and Breadcrumb */}
          <div className="flex items-center">
            {/* Mobile Menu Button */}
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Toggle sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumb */}
            <div className="hidden md:flex items-center ml-4">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                {currentWorkspace?.name || 'No workspace selected'}
              </span>
              {currentWorkspace && (
                <span className="mx-2 text-slate-400 dark:text-slate-600"></span>
              )}
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Dashboard
              </span>
            </div>
          </div>

          {/* Right Section: Search, Notifications, User Menu */}
          <div className="flex items-center gap-2">
            {/* Search for desktop only */}
            <div className="hidden md:block relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-slate-400" />
              </div>
              <input 
                type="search" 
                placeholder="Search feedback..."
                className="pl-10 pr-4 py-2 w-64 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                aria-label="Search feedback"
              />
            </div>

            {/* Workspace switcher for desktop */}
            <div className="hidden md:block">
              <WorkspaceSwitcher />
            </div>

            {/* Theme Toggle */}
            <ThemeToggleCompact />

            {/* Notifications */}
            <button
              className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 relative"
              aria-label="View notifications"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full"></span>
            </button>

            {/* User Menu */}
            <div className="relative">
              <button 
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="User menu"
                aria-expanded={showUserMenu}
              >
                <div className="h-8 w-8 rounded-full gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-semibold">
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className="hidden md:inline text-sm font-medium text-slate-700 dark:text-slate-300">
                  {user?.name}
                </span>
                <User className="hidden md:block h-4 w-4 text-slate-500" />
              </button>

              {/* Dropdown Menu */}
              {showUserMenu && (
                <>
                  {/* Backdrop */}
                  <div 
                    className="fixed inset-0 z-40"
                    onClick={() => setShowUserMenu(false)}
                    aria-hidden="true"
                  />

                  {/* Menu */}
                  <div className="absolute right-0 mt-2 w-48 rounded-lg shadow-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 z-50">
                    <div className="py-2">
                      <div className="px-4 py-2 border-b border-slate-700">
                        <p className="text-sm font-medium text-slate-900 dark:text-white">
                          {user?.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {user?.email}
                        </p>
                      </div>

                      <button
                        onClick={handleLogout}
                        className="flex items-center w-full px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        <LogOut className="mr-3 h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default TopBar;
