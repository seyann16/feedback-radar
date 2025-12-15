import React from "react";
import { useUIStore } from "../stores/useUIStore";
import { Toast } from "../stores/useUIStore";
import { CheckCircle, XCircle, Info, AlertTriangle, X } from "lucide-react";

const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useUIStore();
  
  if (toasts.length === 0) return null;

  const getIcon = (type: Toast['type']) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-400" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-400" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-400" />;
      case 'info':
      default:
        return <Info className="w-5 h-5 text-blue-400" />;
    }
  };

  const getStyles = (type: Toast['type']) => {
    const baseStyles = 'rounded-lg shadow-lg border backdrop-blur-sm transform transition-all duration-300';

    switch (type) {
      case 'success':
        return `${baseStyles} bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-800 dark:text-green-200`;
      case 'error':
        return `${baseStyles} bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800 dark:text-red-200`;
      case 'warning':
        return `${baseStyles} bg-yellow-50 border-yellow-200 text-yellow-800 dark:bg-yellow-900/20 dark:border-yellow-800 dark:text-yellow-200`;
      case 'info':
      default:
        return `${baseStyles} bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-200`;
    }
  };

  const getStatusClasses = (status: Toast["status"]) => {
    if (status === "entering") return "opacity-0 -translate-y-2";
    if (status === "visible") return "opacity-100 -translate-y-0";
    if (status === "leaving") return "opacity-0 translate-y-2"; 
  };

  return (
    <div 
      className="fixed top-4 right-4 z-50 max-w-md w-full space-y-3"
      role="region"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <div 
          key={toast.id}
          className={`${getStyles(toast.type)} p-4 flex items-start gap-3 ${getStatusClasses(toast.status)}`}
          role="alert"
        >
          {/* Icon */}
          <div className="shrink-0 mt-0.5">
            {getIcon(toast.type)}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm">{toast.title}</p>
            {toast.message && (
              <p className="text-sm opacity-90 mt-1">{toast.message}</p>
            )}
          </div>

          {/* Close Button */}
          <button 
            onClick={() => removeToast(toast.id)}
            className="shrink-0 ml-2 p-1 hover:opacity-70 transition-opacity"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export default ToastContainer;
