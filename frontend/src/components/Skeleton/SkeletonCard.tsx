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
      className={`bg-surface border border-border rounded-lg overflow-hidden animate-pulse ${className}`}
      aria-hidden="true"
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="h-4 bg-bg-secondary rounded w-1/3"></div>
          <div className="h-4 bg-bg-secondary rounded w-1/6"></div>
        </div>
        <div className={`${height} bg-bg-secondary rounded`}></div>
        <div className="mt-4 flex items-center justify-between">
          <div className="h-3 bg-bg-secondary rounded w-1/4"></div>
          <div className="h-3 bg-bg-secondary rounded w-1/5"></div>
        </div>
      </div>
    </div>
  );
};

export default SkeletonCard;
