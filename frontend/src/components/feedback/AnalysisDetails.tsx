import React from "react";
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Calendar, 
  Tag, 
  BarChart3,
  AlertCircle,
  CheckCircle2,
  XCircle
} from "lucide-react";

interface FeedbackItem {
  id: number;
  text: string;
  sentiment: "positive" | "negative" | "neutral";
  sentiment_confidence?: number;
  themes: Array<{ id: number; name: string }>;
  csv_upload_id: number;
  workspace_id: number;
  created_at: string;
  metadata?: Record<string, any>;
}

interface AnalysisDetailsProps {
  item: FeedbackItem | null;
  onClose?: () => void;
}

const AnalysisDetails: React.FC<AnalysisDetailsProps> = ({ item, onClose }) => {
  if (!item) {
    return (
      <div className="h-full flex items-center justify-center text-text-tertiary rounded-lg bg-bg-secondary border border-border">
        <div className="text-center">
          <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="text-text-secondary">Select feedback to analyze</p>
        </div>
      </div>
    );
  }

  const getSentimentIcon = () => {
    switch (item.sentiment) {
      case "positive":
        return <CheckCircle2 className="w-5 h-5 text-success" />;
      case "negative":
        return <XCircle className="w-5 h-5 text-error" />;
      default:
        return <Minus className="w-5 h-5 text-text-tertiary" />;
    }
  };

  const getSentimentColor = () => {
    switch (item.sentiment) {
      case "positive":
        return "text-success bg-success-light border-success";
      case "negative":
        return "text-error bg-error-light border-error";
      default:
        return "text-text-tertiary bg-bg-secondary border-border";
    }
  };

  const confidence = item.sentiment_confidence ?? item.metadata?.confidence ?? 0;
  const aiProvider = item.metadata?.ai_provider || "unknown";

  return (
    <div className="h-full bg-surface border border-border rounded-lg p-6 md:p-8 flex flex-col overflow-y-auto">
      {/* Header */}
      <div className="flex justify-between items-start mb-6 pb-4 border-b border-border">
        <div>
          <h2 className="text-lg font-bold text-text-primary mb-1">Analysis Details</h2>
          <p className="text-xs text-text-tertiary">Feedback ID: {item.id}</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden p-2 bg-bg-secondary rounded-md hover:bg-bg-tertiary transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        )}
      </div>

      {/* Feedback Text */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-text-secondary mb-2 flex items-center gap-2">
          <BarChart3 className="w-4 h-4" />
          Feedback Text
        </h3>
        <div className="bg-bg-secondary border border-border rounded-lg p-4">
          <p className="text-text-primary leading-relaxed">{item.text}</p>
        </div>
      </div>

      {/* Sentiment Analysis */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-text-secondary mb-3 flex items-center gap-2">
          <TrendingUp className="w-4 h-4" />
          Sentiment Analysis
        </h3>
        <div className="space-y-3">
          <div className={`flex items-center justify-between p-4 rounded-lg border ${getSentimentColor()}`}>
            <div className="flex items-center gap-3">
              {getSentimentIcon()}
              <div>
                <p className="font-semibold capitalize">{item.sentiment}</p>
                <p className="text-xs opacity-75">AI Provider: {aiProvider}</p>
              </div>
            </div>
            {confidence > 0 && (
              <div className="text-right">
                <p className="text-sm font-bold">{Math.round(confidence * 100)}%</p>
                <p className="text-xs opacity-75">Confidence</p>
              </div>
            )}
          </div>

          {/* Confidence Bar */}
          {confidence > 0 && (
            <div className="w-full bg-bg-secondary rounded-full h-2 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  item.sentiment === "positive"
                    ? "bg-success"
                    : item.sentiment === "negative"
                    ? "bg-error"
                    : "bg-text-tertiary"
                }`}
                style={{ width: `${confidence * 100}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Themes */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-text-secondary mb-3 flex items-center gap-2">
          <Tag className="w-4 h-4" />
          Associated Themes
        </h3>
        {item.themes && item.themes.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {item.themes.map((theme) => (
              <span
                key={theme.id}
                className="px-3 py-1.5 bg-primary-light text-primary-dark rounded-lg text-sm font-medium border border-primary"
              >
                {theme.name}
              </span>
            ))}
          </div>
        ) : (
          <div className="bg-bg-secondary border border-border rounded-lg p-4 text-center">
            <p className="text-text-tertiary text-sm">No themes assigned yet</p>
          </div>
        )}
      </div>

      {/* Metadata */}
      {item.metadata && Object.keys(item.metadata).length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-text-secondary mb-3">Additional Information</h3>
          <div className="bg-bg-secondary border border-border rounded-lg p-4 space-y-2">
            {item.metadata.processed_at && (
              <div className="flex justify-between text-sm">
                <span className="text-text-tertiary">Processed At:</span>
                <span className="text-text-primary">
                  {new Date(item.metadata.processed_at).toLocaleString()}
                </span>
              </div>
            )}
            {Object.entries(item.metadata)
              .filter(([key]) => !["processed_at", "ai_provider", "confidence"].includes(key))
              .map(([key, value]) => (
                <div key={key} className="flex justify-between text-sm">
                  <span className="text-text-tertiary capitalize">{key.replace(/_/g, " ")}:</span>
                  <span className="text-text-primary">
                    {typeof value === "object" ? JSON.stringify(value) : String(value)}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Timestamp */}
      <div className="mt-auto pt-4 border-t border-border">
        <div className="flex items-center gap-2 text-xs text-text-tertiary">
          <Calendar className="w-4 h-4" />
          <span>Created: {new Date(item.created_at).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
};

export default AnalysisDetails;
