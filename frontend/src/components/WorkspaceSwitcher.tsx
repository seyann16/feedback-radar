import React, { useState } from "react";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import { useUIStore } from "../stores/useUIStore";
import { ChevronDown, Building, Plus, Check } from "lucide-react";

const WorkspaceSwitcher: React.FC = () => {
  const { workspaces, currentWorkspace, switchWorkspace, createWorkspace } = useWorkspaceStore();
  const { addToast } = useUIStore();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');

  const handleSwitch = async (workspaceId: number) => {
    const success = await switchWorkspace(workspaceId);
    if (success) {
      addToast({
        type: 'success',
        title: 'Workspace switched',
        message: 'You are now viewing the selected workspace',
        duration: 3000,
      });
      setIsOpen(false);
    } else {
      addToast({
        type: 'error',
        title: 'Failed to switch workspace',
        message: 'Please try again',
        duration: 5000,
      });
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;

    setIsCreating(true);
    try {
      const workspace = await createWorkspace(newWorkspaceName.trim());
      if (workspace) {
        addToast({
          type: 'success',
          title: 'Workspace created',
          message: `"${workspace.name}" has been created`,
          duration: 5000,
        });
        setNewWorkspaceName('');
        setIsCreating(false);
        setIsOpen(false);
      }
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Failed to create workspace',
        message: 'Please try again',
        duration: 5000,
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="relative">
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        aria-label="Switch workspace"
        aria-expanded={isOpen}
      >
        <Building className="h-4 w-4 text-slate-600 dark:text-slate-400" />
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate max-w-[120px]">
          {currentWorkspace?.name || 'Select workspace'}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${
          isOpen ? 'rotate-180' : ''
        }`} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          {/* Menu */}
          <div className="absolute right-0 mt-2 w-64 rounded-lg shadow-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 z-50">
            <div className="p-2">
              {/* Header */}
              <div className="px-3 py-3 border-b border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Your Workspaces
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Switch between workspaces
                </p>
              </div>

              {/* Workspace List */}
              <div className="max-h-60 overflow-y-auto py-1">
                {workspaces.length === 0 ? (
                  <div className="px-3 py-4 text-center">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No workspaces found
                    </p>
                  </div>
                ) : (
                  workspaces.map((workspace) => (
                    <button
                      key={workspace.id}
                      onClick={() => handleSwitch(workspace.id)} 
                      className={`flex items-center justify-between w-full px-3 py-2 rounded text-left hover:bg-slate-100 dark:hover:bg-slate-700 ${
                        workspace.id === currentWorkspace?.id ? 'bg-primary-50 dark:bg-primary-900/20' : ''
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {workspace.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            {workspace.role}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {workspace.ai_calls_today} AI calls today
                          </span>
                        </div>
                      </div>
                      {workspace.id === currentWorkspace?.id && (
                        <Check className="h-4 w-4 text-primary-600 dark:text-primary-400 ml-2 shrink-0" />
                      )}
                    </button>
                  ))
                )}
              </div>

              {/* Create new Workspace */}
              <div className="border-t border-slate-200 dark:border-slate-700 pt-2 mt-2">
                <form onSubmit={handleCreateWorkspace}>
                  <div className="px-3 py-2">
                    <label htmlFor="new-workspace" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Create New Workspace
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="new-workspace"
                        type="text"
                        value={newWorkspaceName}
                        onChange={(e) => setNewWorkspaceName(e.target.value)}
                        placeholder="Workspace name"
                        className="flex-1 px-3 py-1.5 text-sm rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary-500"
                        disabled={isCreating} 
                      />
                      <button
                        type="submit"
                        disabled={isCreating || !newWorkspaceName.trim()}
                        className="px-3 py-1.5 bg-primary-600 text-white rounded hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isCreating ? '...' : <Plus className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default WorkspaceSwitcher;
