import { useEffect, useState } from "react";
import type { ContentBundle } from "../core/content/bundle.ts";
import type { ProgressSnapshot } from "../server/service.ts";
import { api } from "./api.ts";
import { Sidebar } from "./components/Sidebar.tsx";
import { isTyping } from "./components/ChoiceQuestion.tsx";
import { AddTermPage } from "./pages/AddTermPage.tsx";
import { BrowsePage } from "./pages/BrowsePage.tsx";
import { ConceptPage } from "./pages/ConceptPage.tsx";
import { Dashboard } from "./pages/Dashboard.tsx";
import { FlaggedPage } from "./pages/FlaggedPage.tsx";
import { LessonPage } from "./pages/LessonPage.tsx";
import { ReviewPage } from "./pages/ReviewPage.tsx";
import { SearchPage } from "./pages/SearchPage.tsx";
import { SettingsPage } from "./pages/SettingsPage.tsx";
import { TermsPage } from "./pages/TermsPage.tsx";
import { href, navigate, type Route, useRoute } from "./router.ts";
import { AppProvider } from "./state.tsx";

export function App() {
  const [loaded, setLoaded] = useState<{ content: ContentBundle; progress: ProgressSnapshot } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.content(), api.progress()])
      .then(([content, progress]) => setLoaded({ content, progress }))
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <div className="boot-message" role="alert">Could not load Backprop: {error}</div>;
  if (!loaded) return <div className="boot-message">Loading…</div>;

  return (
    <AppProvider content={loaded.content} initialProgress={loaded.progress}>
      <Shell />
    </AppProvider>
  );
}

function Shell() {
  const route = useRoute();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu whenever the page changes.
  useEffect(() => setMenuOpen(false), [route]);

  // "/" opens search from anywhere (unless typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !isTyping(e) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        navigate(href.search());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <button
          className="menu-button"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={() => setMenuOpen((open) => !open)}
        >
          Menu
        </button>
        <a className="brand" href={href.dashboard()}>Backprop</a>
        <nav className="topnav" aria-label="Main">
          <a href={href.dashboard()} aria-current={route.page === "dashboard" ? "page" : undefined}>Home</a>
          <a href={href.review()} aria-current={route.page === "review" ? "page" : undefined}>Review</a>
          <a href={href.cards()} aria-current={route.page === "cards" ? "page" : undefined}>Flashcards</a>
          <a href={href.search()} aria-current={route.page === "search" ? "page" : undefined} aria-keyshortcuts="/">Search</a>
          <a href={href.add()} aria-current={route.page === "add" ? "page" : undefined} className="add-link">+ Add</a>
        </nav>
      </header>
      <Sidebar id="sidebar" open={menuOpen} route={route} />
      <main id="main" className="main" tabIndex={-1}>
        <Page route={route} />
      </main>
    </div>
  );
}

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case "dashboard":
      return <Dashboard />;
    case "lesson":
      return <LessonPage key={route.lessonId} lessonId={route.lessonId} step={route.step} />;
    case "concept":
      return <ConceptPage key={route.conceptId} conceptId={route.conceptId} />;
    case "review":
      return <ReviewPage />;
    case "cards":
      return <BrowsePage />;
    case "search":
      // Keyed by query so navigating to a new search URL starts fresh.
      return <SearchPage key={route.query} initialQuery={route.query} />;
    case "add":
      return <AddTermPage />;
    case "terms":
      return <TermsPage />;
    case "flagged":
      return <FlaggedPage />;
    case "settings":
      return <SettingsPage />;
    case "not-found":
      return (
        <div className="page">
          <h1>Page not found</h1>
          <p>
            Nothing lives at <code>{route.path}</code>. <a href={href.dashboard()}>Go home</a>.
          </p>
        </div>
      );
  }
}
