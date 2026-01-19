import React, { useState, useEffect } from "react";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import { useUIStore } from "../stores/useUIStore";
import { useFeedbackInfiniteQuery, FeedbackFilters } from "../hooks/useFeedbackInfiniteQuery";
import FeedbackSearch from "../components/feedback/FeedbackSearch";
import VirtualizedFeedbackList from "../components/feedback/VirtualizedFeedbackList";
import { MessageSquare, AlertCircle, Layers } from "lucide-react";

const Feedback = () => {
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const { addToast } = useUIStore();

  const [selectedItemId, setSelectedItemId] = useState<number | undefined>(undefined);
  const [filters, setFilters] = useState<FeedbackFilters>({
    search: "",
    sentiment: [],
    themes: [],
    dateRange: { start: null, end: null },
  });

  const {
    allFeedbackItems,
    error: apiError
  } = useFeedbackInfiniteQuery({
    workspaceId: currentWorkspace?.id || 0,
    filters,
    pageSize: 50,
    enabled: !!currentWorkspace
  });

  useEffect(() => {
    if (apiError) {
      addToast({
        type: "error",
        title: "Connection Error",
        message: "Could not load feedback. Check your connection.",
        duration: 5000,
      });
    }
  }, [apiError, addToast]);

  const handleFilterChange = (newFilters: any) => {
    setFilters(prev => ({
      ...prev,
      search: newFilters.query,
      sentiment: newFilters.sentiment,
      themes: newFilters.themes,
      dateRange: newFilters.dateRange
    }));
  };

  if (!currentWorkspace) {
    return (
      <div className="h-[calc(100vh-80px)] flex flex-col items-center justify-center text-text-tertiary bg-bg-primary">
        <Layers className="w-12 h-12 mb-4 text-text-tertiary opacity-50" />
        <h2 className="text-lg font-semibold text-text-secondary">No Workspace Selected</h2>
        <p className="text-sm text-text-tertiary">Please select or create a workspace to view feedback.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col">
      <header className="px-4 md:px-6 lg:px-8 py-4 md:py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-text-primary">Feedbacks</h1>
            <p className="text-text-secondary mt-1">Take a look at your feedbacks</p>
          </div>

        <div className="text-sm text-text-secondary hidden sm:block">
           <span className="inline-flex items-center gap-2 px-4 py-2 bg-success-light text-success-dark rounded-lg border border-border">
             <span className="w-2 h-2 rounded-full bg-success animate-pulse"></span>
             Live Data
           </span>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 h-[calc(100vh-80px)]">

        <div className="lg:col-span-8 flex flex-col h-full space-y-4">

          <div className="flex-none">
            <FeedbackSearch
              workspaceId={currentWorkspace.id}
              feedbackItems={allFeedbackItems}
              onFilterChange={handleFilterChange}
            />
          </div>

          <div className="flex-1 min-h-0 bg-surface border border-border rounded-lg overflow-hidden relative">
            <VirtualizedFeedbackList
              workspaceId={currentWorkspace.id}
              filters={filters}
              onItemClick={(item) => setSelectedItemId(item.id)}
              selectedItemId={selectedItemId}
              height={600}
            />
          </div>
        </div>

        <div className={`lg:col-span-4 lg:block ${selectedItemId ? 'block fixed inset-0 z-50 bg-surface lg:static lg:bg-transparent' : 'hidden'}`}>
           {selectedItemId ? (
             <div className="h-full bg-surface border border-border rounded-lg p-6 md:p-8 flex flex-col">
               <div className="flex justify-between items-start mb-6">
                 <h2 className="text-lg font-bold text-text-primary">Analysis Details</h2>
                 <button
                   onClick={() => setSelectedItemId(undefined)}
                   className="lg:hidden p-2 bg-bg-secondary rounded-md hover:bg-bg-tertiary transition-colors"
                 >
                   ✕
                 </button>
               </div>

               <div className="flex-1 flex flex-col items-center justify-center text-text-tertiary rounded-lg bg-bg-secondary p-8 text-center">
                 <AlertCircle className="w-8 h-8 mb-2 text-text-tertiary opacity-50" />
                 <p className="text-sm text-text-secondary">
                   Selected Feedback ID: <span className="font-mono text-text-primary">{selectedItemId}</span>
                 </p>
                 <p className="text-xs text-text-tertiary mt-2">
                   (AI Analysis Panel would go here)
                 </p>
               </div>
             </div>
           ) : (
             <div className="h-full flex items-center justify-center text-text-tertiary rounded-lg bg-bg-secondary border border-border">
               <div className="text-center">
                 <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
                 <p className="text-text-secondary">Select feedback to analyze</p>
               </div>
             </div>
           )}
        </div>

      </main>
    </div>
  );
};

export default Feedback;
