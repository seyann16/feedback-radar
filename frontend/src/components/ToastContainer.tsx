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
        return <CheckCircle className="w-5 h-5 text-success" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-error" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-warning" />;
      case 'info':
      default:
        return <Info className="w-5 h-5 text-primary" />;
    }
  };

  const getStyles = (type: Toast['type']) => {
    const baseStyles = 'rounded-lg shadow-md border backdrop-blur-sm transform transition-all duration-300';

    switch (type) {
      case 'success':
        return `${baseStyles} bg-success-light border-success text-success-dark`;
      case 'error':
        return `${baseStyles} bg-error-light border-error text-error-dark`;
      case 'warning':
        return `${baseStyles} bg-warning-light border-warning text-warning-dark`;
      case 'info':
      default:
        return `${baseStyles} bg-primary-light border-primary text-primary-dark`;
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
