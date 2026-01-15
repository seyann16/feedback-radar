import React, { useState, useEffect } from "react";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";
import { useUIStore } from "../../stores/useUIStore";
import { useFeedbackInfiniteQuery, FeedbackFilters } from "../../hooks/useFeedbackInfiniteQuery";
import FeedbackSearch from "../../components/feedback/FeedbackSearch";
import VirtualizedFeedbackList from "../../components/feedback/VirtualizedFeedbackList";
import { MessageSquare, AlertCircle, Layers } from "lucide-react";

const FeedbackPage = () => {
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
      <div className="h-[calc(100vh-80px)] flex flex-col items-center justify-center text-gray-400 bg-gray-50">
        <Layers className="w-12 h-12 mb-4 text-gray-300" />
        <h2 className="text-lg font-semibold text-gray-600">No Workspace Selected</h2>
        <p className="text-sm">Please select or create a workspace to view feedback.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg text-white">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Feedback Radar</h1>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              Workspace: <span className="font-medium text-gray-700">{currentWorkspace.name}</span>
            </p>
          </div>
        </div>
        
        <div className="text-sm text-gray-500 hidden sm:block">
           <span className="inline-flex items-center gap-2 px-2 py-1 bg-green-50 text-green-700 rounded-md border border-green-100">
             <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
             Live Data
           </span>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-80px)]">
        
        <div className="lg:col-span-8 flex flex-col h-full space-y-4">
          
          <div className="flex-none">
            <FeedbackSearch 
              workspaceId={currentWorkspace.id}
              feedbackItems={allFeedbackItems} 
              onFilterChange={handleFilterChange}
            />
          </div>

          <div className="flex-1 min-h-0 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden relative">
            <VirtualizedFeedbackList 
              workspaceId={currentWorkspace.id}
              filters={filters}
              onItemClick={(item) => setSelectedItemId(item.id)}
              selectedItemId={selectedItemId}
              height={600} 
            />
             <style>{`
              @media (min-width: 1024px) {
                .contain-strict {
                  height: calc(100vh - 280px) !important;
                }
              }
            `}</style>
          </div>
        </div>

        <div className={`lg:col-span-4 lg:block ${selectedItemId ? 'block fixed inset-0 z-50 bg-white lg:static lg:bg-transparent' : 'hidden'}`}>
           {selectedItemId ? (
             <div className="h-full bg-white rounded-2xl shadow-sm border border-gray-200 p-6 flex flex-col animate-in slide-in-from-right-10 duration-200">
               <div className="flex justify-between items-start mb-6">
                 <h2 className="text-lg font-bold text-gray-900">Analysis Details</h2>
                 <button 
                   onClick={() => setSelectedItemId(undefined)}
                   className="lg:hidden p-2 bg-gray-100 rounded-full hover:bg-gray-200"
                 >
                   ✕
                 </button>
               </div>
               
               <div className="flex-1 flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-100 rounded-xl p-4 text-center">
                 <AlertCircle className="w-8 h-8 mb-2 text-blue-200" />
                 <p className="text-sm text-gray-500">
                   Selected Feedback ID: <span className="font-mono text-gray-700">{selectedItemId}</span>
                 </p>
                 <p className="text-xs text-gray-400 mt-2">
                   (AI Analysis Panel would go here)
                 </p>
               </div>
             </div>
           ) : (
             <div className="h-full flex items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
               <div className="text-center">
                 <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
                 <p>Select feedback to analyze</p>
               </div>
             </div>
           )}
        </div>

      </main>
    </div>
  );
};

export default Feedback;
