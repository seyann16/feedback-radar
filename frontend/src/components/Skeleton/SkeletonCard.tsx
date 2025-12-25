import React from "react";

interface SkeletonCardProps {
  height?: string;
  className?: string;
}

const SkeletonCard: React.FC<SkeletonCardProps> = ({
  height = 'h-32',
  className = ''
}) => {
  return (
    <div 
      className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden animate-pulse ${className}`}
      aria-hidden="true"
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/3"></div>
          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/6"></div>
        </div>
        <div className={`${height} bg-linear-to-r from-slate-200 dark:from-slate-700 to-slate-300 dark:to-slate-600 rounded`}></div>
        <div className="mt-4 flex items-center justify-between">
          <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/4"></div>
          <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/5"></div>
        </div>
      </div>
    </div>
  );
};

export default SkeletonCard;
