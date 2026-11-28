import React, { Suspense, lazy, useCallback, useEffect } from "react";
import { ReaderStoreProvider, useReaderStore } from "../state/readerContext";
import { LibraryView } from "../features/library/LibraryView";
import { ErrorBoundary } from "./ErrorBoundary";

const ReaderView = lazy(() =>
  import("../features/reader/ReaderView").then((m) => ({ default: m.ReaderView }))
);

export interface AppProps {
  api?: import("../lib/tauri").LumaApiClient;
}

const ViewLoadingFallback: React.FC<{ label?: string }> = ({ label = "Loading view..." }) => (
  <div className="flex-1 h-full w-full flex items-center justify-center text-xs text-[#78716C] dark:text-[#A8A29E]">
    {label}
  </div>
);

const AppContent: React.FC = () => {
  const currentBook = useReaderStore((s) => s.currentBook);
  const closeReader = useReaderStore((s) => s.closeReader);
  const settings = useReaderStore((s) => s.settings);
  const updateSettings = useReaderStore((s) => s.updateSettings);

  const isDarkMode = settings.theme === "dark";

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDarkMode);
    root.style.colorScheme = isDarkMode ? "dark" : "light";
  }, [isDarkMode]);

  const handleToggleDarkMode = useCallback(() => {
    updateSettings({ theme: isDarkMode ? "light" : "dark" });
  }, [isDarkMode, updateSettings]);

  return (
    <main className="h-screen w-screen flex flex-col bg-[#FAF7F2] text-[#1C1917] antialiased overflow-hidden transition-colors dark:bg-[#141312] dark:text-[#F5F1EA]">
      <ErrorBoundary
        fallbackTitle={currentBook ? "Reader encountered an error" : "Library encountered an error"}
        onReset={currentBook ? closeReader : undefined}
      >
        {currentBook ? (
          <Suspense fallback={<ViewLoadingFallback label="Opening reader..." />}>
            <ReaderView
              book={currentBook}
              isDarkMode={isDarkMode}
              onToggleDarkMode={handleToggleDarkMode}
            />
          </Suspense>
        ) : (
          <LibraryView
            isDarkMode={isDarkMode}
            onToggleDarkMode={handleToggleDarkMode}
          />
        )}
      </ErrorBoundary>
    </main>
  );
};

export const App: React.FC<AppProps> = ({ api }) => {
  const content = <AppContent />;
  return api ? <ReaderStoreProvider api={api}>{content}</ReaderStoreProvider> : content;
};
