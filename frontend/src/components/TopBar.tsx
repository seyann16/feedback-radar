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
    <header className="sticky top-0 z-40 bg-surface border-b border-border">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Left Section: Menu Button and Breadcrumb */}
          <div className="flex items-center gap-4">
            {/* Mobile Menu Button */}
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-md text-text-secondary hover:bg-bg-secondary hover:text-text-primary lg:hidden transition-colors"
              aria-label="Toggle sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumb */}
            <div className="hidden md:flex items-center gap-2">
              <span className="text-sm font-medium text-text-secondary">
                {currentWorkspace?.name || 'No workspace selected'}
              </span>
              
            </div>
          </div>

          {/* Right Section: Search, Notifications, User Menu */}
          <div className="flex items-center gap-2">
            
            {/* Workspace switcher for desktop */}
            <div className="hidden md:block">
              <WorkspaceSwitcher />
            </div>

            {/* Theme Toggle */}
            <ThemeToggleCompact />

            {/* Notifications */}
            <button
              className="flex items-center justify-center p-2 rounded-md text-text-secondary hover:bg-bg-secondary hover:text-text-primary relative transition-colors"
              aria-label="View notifications"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-error rounded-full border border-surface"></span>
            </button>

            {/* User Menu */}
            <div className="relative">
              <button 
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-2 rounded-md hover:bg-bg-secondary transition-colors"
                aria-label="User menu"
                aria-expanded={showUserMenu}
              >
                <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-white font-semibold text-sm">
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className="hidden md:inline text-sm font-medium text-text-primary">
                  {user?.name}
                </span>
                <User className="hidden md:block h-4 w-4 text-text-secondary" />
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
                  <div className="absolute right-0 mt-2 w-48 rounded-lg shadow-md bg-surface border border-border z-50">
                    <div className="py-2">
                      <div className="px-4 py-2 border-b border-border">
                        <p className="text-sm font-medium text-text-primary">
                          {user?.name}
                        </p>
                        <p className="text-xs text-text-secondary mt-1">
                          {user?.email}
                        </p>
                      </div>

                      <button
                        onClick={handleLogout}
                        className="flex items-center w-full px-4 py-2 text-sm text-error hover:bg-error-light transition-colors"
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
