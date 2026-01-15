import React, { useState, useEffect, useRef } from "react";
import {
  Eye,
  EyeOff,
  Volume2,
  Contrast,
  Type,
  HelpCircle,
  X,
  Check,
} from "lucide-react";

/**
 * 1. STANDALONE ACCESSIBILITY TOOLBAR
 * - No Framer Motion (Uses CSS Transitions)
 * - No 'cn' utility dependency
 * - No Radix UI
 */
export const AccessibilityToolbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [settings, setSettings] = useState({
    highContrast: false,
    largeText: false,
    reducedMotion: false,
    screenReader: false,
    fontSize: 100, // percentage
    saturation: 100, // percentage
  });

  // Apply settings to document efficiently
  useEffect(() => {
    const root = document.documentElement;

    // Batch style updates to prevent multiple reflows
    const styleUpdates: Record<string, string> = {};

    styleUpdates.filter = settings.highContrast
      ? `contrast(1.5) saturate(${settings.saturation}%)`
      : `saturate(${settings.saturation}%)`;

    styleUpdates.fontSize = settings.largeText
      ? "125%"
      : `${settings.fontSize}%`;

    if (settings.reducedMotion) {
      root.style.setProperty("--motion-reduced", "reduce");
    } else {
      root.style.removeProperty("--motion-reduced");
    }

    // Apply all styles
    Object.assign(root.style, styleUpdates);

    // Announce to screen reader
    if (settings.screenReader) {
      const announcement = document.getElementById("a11y-announcement");
      if (announcement)
        announcement.textContent = "Accessibility settings updated";
    }
  }, [settings]);

  const toggleSetting = (key: keyof typeof settings, value?: any) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value !== undefined ? value : !prev[key],
    }));
  };

  const features = [
    {
      icon: Contrast,
      label: "High Contrast",
      active: settings.highContrast,
      onClick: () => toggleSetting("highContrast"),
      description: "Increase contrast for better visibility",
    },
    {
      icon: Type,
      label: "Large Text",
      active: settings.largeText,
      onClick: () => toggleSetting("largeText"),
      description: "Increase text size for better readability",
    },
    {
      icon: Eye,
      label: "Reduced Motion",
      active: settings.reducedMotion,
      onClick: () => toggleSetting("reducedMotion"),
      description: "Reduce animations",
    },
    {
      icon: Volume2,
      label: "Screen Reader",
      active: settings.screenReader,
      onClick: () => toggleSetting("screenReader"),
      description: "Optimize for screen readers",
    },
  ];

  return (
    <>
      <div
        id="a11y-announcement"
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      />

      <button
        className={`fixed right-6 bottom-6 z-50 w-12 h-12 rounded-full shadow-xl flex items-center justify-center text-white transition-transform duration-200 active:scale-90 hover:scale-110 ${
          isOpen ? "bg-red-600 rotate-45" : "bg-blue-600"
        }`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label={
          isOpen
            ? "Close accessibility settings"
            : "Open accessibility settings"
        }
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <X className="w-6 h-6" />
        ) : (
          <HelpCircle className="w-6 h-6" />
        )}
      </button>

      {isOpen && (
        <div
          className="fixed right-6 bottom-24 z-50 bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 w-80 animate-in slide-in-from-bottom-5 fade-in duration-200"
          role="dialog"
          aria-label="Accessibility settings"
        >
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                Accessibility Settings
              </h3>
              <p className="text-sm text-gray-600">Customize your experience</p>
            </div>

            {/* Quick Features Grid */}
            <div className="grid grid-cols-2 gap-3">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <button
                    key={feature.label}
                    onClick={feature.onClick}
                    className={`p-4 rounded-xl border transition-all flex flex-col items-center gap-2 ${
                      feature.active
                        ? "bg-blue-50 border-blue-200 text-blue-700"
                        : "bg-gray-50 border-gray-200 hover:bg-gray-100"
                    }`}
                    aria-pressed={feature.active}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-sm font-medium">{feature.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Sliders */}
            <div className="space-y-4">
              <div>
                <label className="flex items-center justify-between text-sm text-gray-700 mb-2">
                  <span>Font Size</span>
                  <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">
                    {settings.fontSize}%
                  </span>
                </label>
                <input
                  type="range"
                  min="80"
                  max="150"
                  step="5"
                  value={settings.fontSize}
                  onChange={(e) =>
                    toggleSetting("fontSize", parseInt(e.target.value))
                  }
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-sm text-gray-700 mb-2">
                  <span>Saturation</span>
                  <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">
                    {settings.saturation}%
                  </span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="200"
                  step="10"
                  value={settings.saturation}
                  onChange={(e) =>
                    toggleSetting("saturation", parseInt(e.target.value))
                  }
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>

            <button
              onClick={() =>
                setSettings({
                  highContrast: false,
                  largeText: false,
                  reducedMotion: false,
                  screenReader: false,
                  fontSize: 100,
                  saturation: 100,
                })
              }
              className="w-full py-3 text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors text-sm font-medium border border-gray-200"
            >
              Reset to Defaults
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const SkipNavigation: React.FC = () => {
  const handleSkip = (e: React.MouseEvent) => {
    e.preventDefault();
    const mainContent = document.querySelector("main");
    if (mainContent) {
      mainContent.focus();
      mainContent.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <a
      href="#main-content"
      onClick={handleSkip}
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-6 focus:py-3 focus:bg-white focus:text-blue-600 focus:rounded-xl focus:shadow-2xl focus:font-medium focus:ring-2 focus:ring-blue-500 transition-opacity"
    >
      Skip to main content
    </a>
  );
};

export const FocusIndicator: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return (
    <div className="relative group focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2 rounded-xl">
      {children}
    </div>
  );
};

export const SrOnly: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <span className="sr-only">{children}</span>;

export const ARIALiveRegion: React.FC<{
  message: string;
  politeness?: "polite" | "assertive";
}> = ({ message, politeness = "polite" }) => (
  <div aria-live={politeness} aria-atomic="true" className="sr-only">
    {message}
  </div>
);

export const FocusTrap: React.FC<{
  children: React.ReactNode;
  isActive: boolean;
  onEscape?: () => void;
}> = ({ children, isActive, onEscape }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onEscape?.();
        return;
      }

      if (e.key !== "Tab" || !containerRef.current) return;

      const focusables = containerRef.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );

      if (!focusables.length) return;

      const first = focusables[0] as HTMLElement;
      const last = focusables[focusables.length - 1] as HTMLElement;

      if (e.shiftKey) {
        if (document.activeElement === first) {
          last.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === last) {
          first.focus();
          e.preventDefault();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isActive, onEscape]);

  return (
    <div ref={containerRef} className="contents">
      {children}
    </div>
  );
};
