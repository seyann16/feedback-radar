import React from "react";

interface SkeletonChartProps {
  className?: string;
}

const SkeletonChart: React.FC<SkeletonChartProps> = ({
  className = '',
}) => {
  return (
    <div 
      className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 animate-pulse ${className}`}
      aria-hidden="true"
    >
      <div className="h-6 bg-slate-200 dark:bg-slate-700 rounded w-1/4 mb-6"></div>
      <div className="h-64 bg-linear-to-r from-slate-200 dark:from-slate-700 to-slate-300 dark:to-slate-600 rounded"></div>
      <div className="mt-4 flex items-center justify-between">
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/5"></div>
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/6"></div>
      </div>
    </div>
  );
};

export default SkeletonChart;
