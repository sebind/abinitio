import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  Code2,
} from 'lucide-react';
import rawDocs from './data/docs.json';
import type { DocsDatabase, Notebook, PageData } from './types/docs';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { DocRenderer } from './components/DocRenderer';
import { TableOfContents } from './components/TableOfContents';
import { SearchModal } from './components/SearchModal';
import {
  applyColorScheme,
  getBookmarks,
  getCompletedPages,
  getCompletedSteps,
  getLastPageForNotebook,
  getStoredScheme,
  saveBookmarks,
  saveCompletedPages,
  saveCompletedSteps,
  setLastPageForNotebook,
  subscribeColorSchemeChanges,
  toggleColorScheme,
} from './utils/storage';

const docsDb = rawDocs as unknown as DocsDatabase;

function resolveInitialPageId(): string {
  const rawHash = window.location.hash.replace(/^#\/?/, '').split('#section=')[0];
  if (rawHash && docsDb.pages[rawHash]) {
    return rawHash;
  }
  // Support matching by notebook id directly e.g. #/gromacs
  const nb = docsDb.notebooks.find((n) => n.id === rawHash);
  if (nb) return nb.defaultPageId;
  return docsDb.notebooks[0].defaultPageId;
}

export const App: React.FC = () => {
  const [activePageId, setActivePageId] = useState<string>(resolveInitialPageId);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [readingProgress, setReadingProgress] = useState(0);
  const [, setThemeTick] = useState(0);

  const [completedPages, setCompletedPages] = useState<Set<string>>(() => getCompletedPages());
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(() => getCompletedSteps());
  const [bookmarks, setBookmarks] = useState<Set<string>>(() => getBookmarks());

  // Conditionally load Popover & CSS Anchor Positioning polyfills only if native support is missing
  useEffect(() => {
    if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
      import('@oddbird/popover-polyfill');
    }
    if (typeof CSS !== 'undefined' && !CSS.supports('anchor-name: --a')) {
      import('@oddbird/css-anchor-positioning');
    }
  }, []);

  // Sync color scheme meta and react to OS/cross-tab changes
  useEffect(() => {
    applyColorScheme(getStoredScheme());
    return subscribeColorSchemeChanges(() => setThemeTick((t) => t + 1));
  }, []);

  const activePage: PageData =
    docsDb.pages[activePageId] || docsDb.pages[docsDb.notebooks[0].defaultPageId];

  const activeNotebook: Notebook = useMemo(
    () =>
      docsDb.notebooks.find((n) => n.id === activePage.notebookId) || docsDb.notebooks[0],
    [activePage.notebookId]
  );

  // Update document title, hash, and remembered last page per notebook
  useEffect(() => {
    document.title = `${activePage.title} | ${activeNotebook.title} — ${docsDb.site.title}`;
    setLastPageForNotebook(activeNotebook.id, activePage.id);
    const desiredHash = `#/${activePage.id}`;
    if (!window.location.hash.startsWith(desiredHash)) {
      window.history.replaceState(null, '', desiredHash);
    }
  }, [activePage, activeNotebook]);

  // Listen to browser hashchange (back/forward navigation)
  useEffect(() => {
    const onHash = () => {
      const next = resolveInitialPageId();
      setActivePageId(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Global keyboard shortcuts: Ctrl+K / Cmd+K for search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (
        e.key === '/' &&
        !searchOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  // Reading progress indicator
  useEffect(() => {
    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setReadingProgress(0);
      } else {
        setReadingProgress(Math.min(1, Math.max(0, window.scrollY / scrollable)));
      }
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, [activePageId]);

  const navigateToPage = useCallback((pageId: string) => {
    if (!docsDb.pages[pageId]) return;
    setActivePageId(pageId);
    window.history.pushState(null, '', `#/${pageId}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectNotebook = useCallback(
    (notebookId: string) => {
      const nb = docsDb.notebooks.find((n) => n.id === notebookId);
      if (!nb) return;
      const remembered = getLastPageForNotebook(nb.id);
      const target = remembered && docsDb.pages[remembered] ? remembered : nb.defaultPageId;
      navigateToPage(target);
    },
    [navigateToPage]
  );

  const handleToggleTheme = useCallback(() => {
    toggleColorScheme();
    setThemeTick((t) => t + 1);
  }, []);

  const handleToggleCompletePage = useCallback(() => {
    setCompletedPages((prev) => {
      const next = new Set(prev);
      if (next.has(activePage.id)) next.delete(activePage.id);
      else next.add(activePage.id);
      saveCompletedPages(next);
      return next;
    });
  }, [activePage.id]);

  const handleToggleStep = useCallback((stepKey: string) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepKey)) next.delete(stepKey);
      else next.add(stepKey);
      saveCompletedSteps(next);
      return next;
    });
  }, []);

  const handleToggleBookmark = useCallback((pageId: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      saveBookmarks(next);
      return next;
    });
  }, []);

  // Prev / Next pages inside current notebook
  const currentIndex = activeNotebook.flatOrder.indexOf(activePage.id);
  const prevPage =
    currentIndex > 0 ? docsDb.pages[activeNotebook.flatOrder[currentIndex - 1]] : null;
  const nextPage =
    currentIndex >= 0 && currentIndex < activeNotebook.flatOrder.length - 1
      ? docsDb.pages[activeNotebook.flatOrder[currentIndex + 1]]
      : null;

  const isCompleted = completedPages.has(activePage.id);
  const isBookmarked = bookmarks.has(activePage.id);

  return (
    <div className={`app-shell notebook-theme-${activeNotebook.id}`}>
      <TopBar
        notebooks={docsDb.notebooks}
        activeNotebook={activeNotebook}
        onSelectNotebook={handleSelectNotebook}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
        mobileDrawerOpen={mobileDrawerOpen}
        onToggleTheme={handleToggleTheme}
        bookmarks={bookmarks}
        pages={docsDb.pages}
        onSelectPage={navigateToPage}
        onRemoveBookmark={(id) => handleToggleBookmark(id)}
        readingProgress={readingProgress}
      />

      <div className="workspace-grid">
        <Sidebar
          notebooks={docsDb.notebooks}
          activeNotebook={activeNotebook}
          activePageId={activePage.id}
          completedPages={completedPages}
          onSelectPage={navigateToPage}
          onSelectNotebook={handleSelectNotebook}
          mobileOpen={mobileDrawerOpen}
          onCloseMobile={() => setMobileDrawerOpen(false)}
        />

        <main id="main-content" className="doc-main">
          <article className="doc-article">
            {/* Breadcrumb Trail */}
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <span className={`breadcrumb-nb nb-${activeNotebook.id}`}>
                {activeNotebook.title}
              </span>
              {activePage.breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  <ChevronRight size={13} className="breadcrumb-sep" aria-hidden="true" />
                  {idx === activePage.breadcrumbs.length - 1 ? (
                    <span className="breadcrumb-current" aria-current="page">
                      {crumb.title}
                    </span>
                  ) : (
                    <a
                      href={`#/${crumb.id}`}
                      className="breadcrumb-link"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToPage(crumb.id);
                      }}
                    >
                      {crumb.title}
                    </a>
                  )}
                </React.Fragment>
              ))}
            </nav>

            {/* Page Hero Header */}
            <header className="doc-header">
              <h1 className="doc-title">{activePage.title}</h1>
              {activePage.description && (
                <p className="doc-description">{activePage.description}</p>
              )}

              <div className="doc-meta-row">
                <div className="doc-meta-stats">
                  <span className="meta-chip">
                    <Clock size={13} aria-hidden="true" />
                    <span>{activePage.readingTimeMin} min read</span>
                  </span>
                  {activePage.codeBlockCount > 0 && (
                    <span className="meta-chip">
                      <Code2 size={13} aria-hidden="true" />
                      <span>
                        {activePage.codeBlockCount}{' '}
                        {activePage.codeBlockCount === 1 ? 'code block' : 'code blocks'}
                      </span>
                    </span>
                  )}
                </div>

                <div className="doc-meta-actions">
                  <button
                    type="button"
                    className={`meta-action-pill ${isCompleted ? 'is-active' : ''}`}
                    onClick={handleToggleCompletePage}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>{isCompleted ? 'Completed' : 'Mark done'}</span>
                  </button>
                  <button
                    type="button"
                    className={`meta-action-pill ${isBookmarked ? 'is-active' : ''}`}
                    onClick={() => handleToggleBookmark(activePage.id)}
                  >
                    <Bookmark size={14} aria-hidden="true" />
                    <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              </div>
            </header>

            {/* Page Content */}
            <div className="doc-content">
              <DocRenderer
                pageId={activePage.id}
                blocks={activePage.blocks}
                completedSteps={completedSteps}
                onToggleStep={handleToggleStep}
              />
            </div>

            {/* Footnotes */}
            {activePage.footnotes.length > 0 && (
              <section className="doc-footnotes" aria-label="Footnotes">
                <h2 className="footnotes-title">Notes</h2>
                <ol className="footnotes-list">
                  {activePage.footnotes.map((fn) => (
                    <li key={fn.id} id={`user-content-fn-${fn.id}`}>
                      {fn.text}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Previous / Next Pagination */}
            <nav className="doc-pagination" aria-label="Page pagination">
              {prevPage ? (
                <a
                  href={`#/${prevPage.id}`}
                  className="pagination-card pagination-prev"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToPage(prevPage.id);
                  }}
                >
                  <span className="pagination-dir">
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Previous</span>
                  </span>
                  <span className="pagination-title">{prevPage.title}</span>
                </a>
              ) : (
                <div />
              )}

              {nextPage ? (
                <a
                  href={`#/${nextPage.id}`}
                  className="pagination-card pagination-next"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToPage(nextPage.id);
                  }}
                >
                  <span className="pagination-dir">
                    <span>Next</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                  <span className="pagination-title">{nextPage.title}</span>
                </a>
              ) : (
                <div />
              )}
            </nav>

            <footer className="doc-footer">
              <span>
                Content sourced from{' '}
                <a href={docsDb.site.sourceUrl} target="_blank" rel="noopener noreferrer">
                  LASER Docs
                </a>
                .
              </span>
              <span>
                {activeNotebook.title} · Page {currentIndex + 1} of {activeNotebook.pageCount}
              </span>
            </footer>
          </article>
        </main>

        <TableOfContents
          page={activePage}
          isCompleted={isCompleted}
          isBookmarked={isBookmarked}
          onToggleComplete={handleToggleCompletePage}
          onToggleBookmark={() => handleToggleBookmark(activePage.id)}
        />
      </div>

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        notebooks={docsDb.notebooks}
        activeNotebookId={activeNotebook.id}
        pages={docsDb.pages}
        onSelectPage={navigateToPage}
      />
    </div>
  );
};

export default App;
