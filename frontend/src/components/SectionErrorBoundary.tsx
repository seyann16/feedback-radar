import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useUIStore } from '../stores/useUIStore';
import { errorLogger } from '../lib/errorLogger';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  sectionName?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Component-level error boundary for isolating errors to specific sections
 * Prevents a single component error from crashing the entire page
 */
class SectionErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    const sectionName = this.props.sectionName || 'section';
    errorLogger.error(`Error in ${sectionName}`, error, {
      componentStack: errorInfo.componentStack,
      sectionName,
    });

    const addToast = useUIStore.getState().addToast;
    if (addToast) {
      addToast({
        type: 'error',
        title: `${sectionName} Error`,
        message: `An error occurred in ${sectionName}. Please try refreshing.`,
        duration: 5000,
      });
    }
  }

  handleReset = (): void => {
    this.setState({
      hasError: false,
      error: null,
    });
    
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="p-6 bg-surface border border-border rounded-lg">
          <div className="flex items-center gap-3 mb-4">
            <AlertCircle className="h-5 w-5 text-error" />
            <h3 className="text-lg font-semibold text-text-primary">
              {this.props.sectionName || 'Section'} Error
            </h3>
          </div>
          
          <p className="text-text-secondary mb-4">
            An error occurred while loading this section. You can continue using other parts of the application.
          </p>

          {import.meta.env.DEV && this.state.error && (
            <details className="mb-4">
              <summary className="cursor-pointer text-sm text-text-tertiary mb-2">
                Error details (development only)
              </summary>
              <pre className="text-xs bg-bg-secondary p-3 rounded overflow-auto max-h-32">
                {this.state.error.toString()}
              </pre>
            </details>
          )}

          <button
            onClick={this.handleReset}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default SectionErrorBoundary;
