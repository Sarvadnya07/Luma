import React, { Suspense, lazy } from "react";
import type { Book, ReadingAnalytics } from "@luma/shared-types";
import type { AnnotationItem } from "../annotations/GlobalAnnotationCenter";
import type { DashboardData } from "../intelligence/ReadingIntelligenceDashboard";
import type { SidebarSection } from "./LibrarySidebar";
import { ErrorBoundary } from "../../app/ErrorBoundary";

const GlobalAnnotationCenter = lazy(() =>
  import("../annotations/GlobalAnnotationCenter").then((m) => ({ default: m.GlobalAnnotationCenter }))
);
const ReadingIntelligenceDashboard = lazy(() =>
  import("../intelligence/ReadingIntelligenceDashboard").then((m) => ({ default: m.ReadingIntelligenceDashboard }))
);
const KnowledgeHome = lazy(() =>
  import("../workspace/KnowledgeHome").then((m) => ({ default: m.KnowledgeHome }))
);
const NotesWorkspace = lazy(() =>
  import("../workspace/NotesWorkspace").then((m) => ({ default: m.NotesWorkspace }))
);
const StudyFlashcards = lazy(() =>
  import("../workspace/StudyFlashcards").then((m) => ({ default: m.StudyFlashcards }))
);
const ResearchProjectWorkspace = lazy(() =>
  import("../workspace/ResearchProjectWorkspace").then((m) => ({ default: m.ResearchProjectWorkspace }))
);
const SyncDeviceCenter = lazy(() =>
  import("../devices/SyncDeviceCenter").then((m) => ({ default: m.SyncDeviceCenter }))
);
const IntegrationsPluginsView = lazy(() =>
  import("../plugins/IntegrationsPluginsView").then((m) => ({ default: m.IntegrationsPluginsView }))
);

export const WORKSPACE_SECTIONS = new Set<SidebarSection>([
  "atrium",
  "notes",
  "flashcards",
  "projects",
  "history",
  "annotations",
  "devices",
  "plugins",
]);

export interface WorkspaceSectionSwitchProps {
  section: SidebarSection;
  books: Book[];
  authorMap: Record<string, string>;
  analytics: ReadingAnalytics | null;
  globalAnnotations: AnnotationItem[];
  onOpenBook: (book: Book) => void;
  onNavigateSection: (section: SidebarSection) => void;
}

function buildDashboardData(
  books: Book[],
  authorMap: Record<string, string>,
  analytics: ReadingAnalytics | null
): DashboardData {
  const completed = books
    .filter((b) => b.reading_status === "completed")
    .map((b) => ({
      id: b.id,
      title: b.title,
      author: authorMap[b.id] || "Unknown Author",
    }));

  const reading = books
    .filter((b) => b.reading_status === "reading")
    .map((b) => ({
      id: b.id,
      title: b.title,
      author: authorMap[b.id] || "Unknown Author",
      focusTime: "Active Session",
      progressPercent: 50,
    }));

  const queue = books
    .filter((b) => b.reading_status === "unread")
    .map((b) => ({
      id: b.id,
      title: b.title,
      author: authorMap[b.id] || "Unknown Author",
    }));

  const dailyStats = analytics?.daily_reading_minutes_last_28_days || [];
  const weeks: number[][] = [];
  for (let w = 0; w < 4; w++) {
    const weekSlice = dailyStats.slice(w * 7, (w + 1) * 7).map((d) => d.intensity);
    while (weekSlice.length < 7) weekSlice.push(0);
    weeks.push(weekSlice);
  }

  const recentSessions =
    analytics?.recent_sessions && analytics.recent_sessions.length > 0
      ? analytics.recent_sessions.map((s) => ({
          id: s.book_id,
          title: s.book_title,
          author: s.book_author,
          focusTime: `${Math.round(s.duration_seconds / 60)}m`,
          progressPercent: Math.round(s.end_progress_pct * 100),
        }))
      : reading.length > 0
      ? reading
      : books.slice(0, 3).map((b) => ({
          id: b.id,
          title: b.title,
          author: authorMap[b.id] || "Unknown Author",
          focusTime: "0m",
          progressPercent: 0,
        }));

  const weeklyHours = analytics ? Number((analytics.weekly_reading_seconds / 3600).toFixed(1)) : 0;
  const completedCount = analytics?.books_completed_count ?? completed.length;
  const timeFocusData =
    analytics?.time_focus_data && analytics.time_focus_data.length >= 6
      ? analytics.time_focus_data.slice(0, 6)
      : [0, 0, 0, 0, 0, 0];

  return {
    heatmap: { weeks, daysLabels: ["M", "Tu", "W", "Th", "F", "Sa", "Su"] },
    completedBooks: completed,
    recentSessions,
    weeklyFocus: {
      hours: weeklyHours,
      change: weeklyHours > 0 ? `+${weeklyHours} Hours` : "0 Hours",
      message: `${books.length} publications indexed • ${completedCount} completed.`,
    },
    queue:
      queue.length > 0
        ? queue
        : books.slice(0, 4).map((b) => ({
            id: b.id,
            title: b.title,
            author: authorMap[b.id] || "Unknown Author",
          })),
    timeFocusData,
  };
}

export const WorkspaceSectionSwitch: React.FC<WorkspaceSectionSwitchProps> = ({
  section,
  books,
  authorMap,
  analytics,
  globalAnnotations,
  onOpenBook,
  onNavigateSection,
}) => {
  const openById = (bookId: string) => {
    const b = books.find((x) => x.id === bookId);
    if (b) onOpenBook(b);
  };

  let view: React.ReactNode = null;
  if (section === "history") {
    view = (
      <ReadingIntelligenceDashboard
        data={buildDashboardData(books, authorMap, analytics)}
        onOpenBook={openById}
        onNavigateTab={(tab) => onNavigateSection(tab as SidebarSection)}
      />
    );
  } else if (section === "atrium") {
    view = (
      <KnowledgeHome
        onNavigateToNotes={() => onNavigateSection("notes")}
        onNavigateToFlashcards={() => onNavigateSection("flashcards")}
        onNavigateToProjects={() => onNavigateSection("projects")}
      />
    );
  } else if (section === "notes") {
    view = <NotesWorkspace />;
  } else if (section === "flashcards") {
    view = <StudyFlashcards />;
  } else if (section === "projects") {
    view = <ResearchProjectWorkspace />;
  } else if (section === "devices") {
    view = <SyncDeviceCenter devices={[]} />;
  } else if (section === "plugins") {
    view = <IntegrationsPluginsView />;
  } else if (section === "annotations") {
    view = <GlobalAnnotationCenter annotations={globalAnnotations} onOpenBook={openById} />;
  }

  return (
    <ErrorBoundary fallbackTitle="Workspace section failed to render">
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center text-xs text-[#78716C] dark:text-[#A8A29E]">
            Loading workspace...
          </div>
        }
      >
        {view}
      </Suspense>
    </ErrorBoundary>
  );
};
