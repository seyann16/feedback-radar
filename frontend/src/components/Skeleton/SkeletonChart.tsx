import React from "react";

interface SkeletonChartProps {
  className?: string;
}

const SkeletonChart: React.FC<SkeletonChartProps> = ({
  className = '',
}) => {
  return (
    <div 
      className={`bg-surface border border-border rounded-lg p-6 animate-pulse ${className}`}
      aria-hidden="true"
    >
      <div className="h-6 bg-bg-secondary rounded w-1/4 mb-6"></div>
      <div className="h-64 bg-bg-secondary rounded"></div>
      <div className="mt-4 flex items-center justify-between">
        <div className="h-3 bg-bg-secondary rounded w-1/5"></div>
        <div className="h-3 bg-bg-secondary rounded w-1/6"></div>
      </div>
    </div>
  );
};

export default SkeletonChart;
