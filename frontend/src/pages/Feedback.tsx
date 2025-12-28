import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, MessageSquare, Filter, Search } from "lucide-react";
import { useUIStore } from '../stores/useUIStore';

const Feedback: React.FC = () => {
  const { addToast } = useUIStore();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-20 mb:pb-0">
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                Feedback
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Browse and analyze all feedback items
              </p>
            </div>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search Input */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
                <input 
                  type="search" 
                  placeholder="Search feedback..."
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  aria-label="Search feedback"
                />
              </div>
            </div>

            {/* Filter Button */}
            <button 
              onClick={() => addToast({
                type: 'info',
                title: 'Filter feature',
                message: 'Advanced filtering coming soon',
                duration: 3000,
              })}
              className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2"
            >
              <Filter className="h-4 w-4" />
              Filter
            </button>

            {/* Export Button */}
            <button
              onClick={() => addToast({
                type: 'info',
                title: 'Export feature',
                message: 'Feedback export coming soon',
                duration: 3000,
              })} 
              className="px-4 py-2 bg-primary-600 text-slate-600 dark:text-slate-800 rounded-lg hover:bg-primary-700 transition-colors"
            >
              Export
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-8">
          <div className="text-center py-12">
            <div className="mx-auto w-20 h-20 mb-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <MessageSquare className="h-10 w-10 text-slate-400" />
            </div>
            <h3 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">
              Feedback List Coming Soon
            </h3>
            <p className="text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-8">
              This page will display all your feedback items with search, filtering, and sorting capabilities. 
              Coming in Day 20.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button 
                onClick={() => addToast({
                  type: 'info',
                  title: 'Virtualized List',
                  message: 'High-performance virtualized list coming soon',
                  duration: 3000,
                })}
                className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                View Demo
              </button>
              <Link
                to="/upload"
                className="px-6 py-3 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                Upload CSV
              </Link>
            </div>
          </div>
        </div>

        {/* Stats Preview */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-700 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                <MessageSquare className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Total Feedback
              </h3>
            </div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">
              0
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              Processed items will appear here
            </p>
          </div>

          <div className="bg-white dark:bg-slate-700 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <Filter className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Filters Available
              </h3>
            </div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">
              0
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              By sentiment, theme, and date
            </p>
          </div>

          <div className="bg-white dark:bg-slate-700 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                <Search className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Search Speed
              </h3>
            </div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">
              &lts;100ms
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              Instant search across all feedback
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Feedback;
