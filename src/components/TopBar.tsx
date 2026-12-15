import React, { useRef } from 'react';
import {
  Atom,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  FlaskConical,
  Menu,
  Moon,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import type { Notebook, PageData } from '../types/docs';

interface TopBarProps {
  notebooks: Notebook[];
  activeNotebook: Notebook;
  onSelectNotebook: (notebookId: string) => void;
  onOpenSearch: () => void;
  onOpenMobileDrawer: () => void;
  mobileDrawerOpen: boolean;
  onToggleTheme: () => void;
  bookmarks: Set<string>;
  pages: Record<string, PageData>;
  onSelectPage: (pageId: string) => void;
  onRemoveBookmark: (pageId: string) => void;
  readingProgress: number;
}

function NotebookIcon({ icon, size = 16 }: { icon: string; size?: number }) {
  if (icon === 'atom') return <Atom size={size} aria-hidden="true" />;
  if (icon === 'molecules') return <FlaskConical size={size} aria-hidden="true" />;
  return <BookOpen size={size} aria-hidden="true" />;
}

export const TopBar: React.FC<TopBarProps> = ({
  notebooks,
  activeNotebook,
  onSelectNotebook,
  onOpenSearch,
  onOpenMobileDrawer,
  mobileDrawerOpen,
  onToggleTheme,
  bookmarks,
  pages,
  onSelectPage,
  onRemoveBookmark,
  readingProgress,
}) => {
  const notebookPopoverRef = useRef<HTMLDivElement>(null);
  const bookmarksPopoverRef = useRef<HTMLDivElement>(null);

  const handleChooseNotebook = (nbId: string) => {
    onSelectNotebook(nbId);
    try {
      notebookPopoverRef.current?.hidePopover();
    } catch {
      // ignore if already hidden
    }
  };

  const handleJumpBookmark = (pageId: string) => {
    onSelectPage(pageId);
    try {
      bookmarksPopoverRef.current?.hidePopover();
    } catch {
      // ignore
    }
  };

  const bookmarkedPages = [...bookmarks]
    .map((id) => pages[id])
    .filter((p): p is PageData => Boolean(p));

  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <div className="top-bar-left">
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={onOpenMobileDrawer}
            aria-label="Open navigation menu"
            aria-expanded={mobileDrawerOpen}
            aria-controls="mobile-nav-drawer"
          >
            <Menu size={19} aria-hidden="true" />
          </button>

          <a
            href={`#/${activeNotebook.defaultPageId}`}
            className="brand-link"
            onClick={(e) => {
              e.preventDefault();
              onSelectPage(activeNotebook.defaultPageId);
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor" opacity="0.14" />
                <path
                  d="M7 16.5L12 6.5L17 16.5M9 13.5H15"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="6.5" r="1.5" fill="currentColor" />
              </svg>
            </span>
            <span className="brand-title">LASER Docs</span>
          </a>

          <span className="top-bar-divider" aria-hidden="true">/</span>

          {/* Notebook Dropdown Trigger (GitBook Space Switcher) */}
          <button
            type="button"
            className={`notebook-trigger notebook-accent-${activeNotebook.id}`}
            popoverTarget="notebook-switcher-popover"
            aria-label={`Select notebook. Current notebook: ${activeNotebook.title}`}
          >
            <span className="notebook-trigger-icon">
              <NotebookIcon icon={activeNotebook.icon} size={15} />
            </span>
            <span className="notebook-trigger-name">{activeNotebook.title}</span>
            <span className="notebook-trigger-count">{activeNotebook.pageCount}</span>
            <ChevronDown size={15} className="notebook-trigger-chevron" aria-hidden="true" />
          </button>

          {/* Native Popover + CSS Anchor Positioned Notebook Dropdown */}
          <div
            ref={notebookPopoverRef}
            id="notebook-switcher-popover"
            {...({ popover: 'auto' } as React.HTMLAttributes<HTMLDivElement>)}
            className="anchored-popover notebook-popover"
          >
            <div className="popover-header">
              <span className="popover-kicker">Select Notebook</span>
              <span className="popover-meta">{notebooks.length} spaces</span>
            </div>
            <div className="notebook-options">
              {notebooks.map((nb) => {
                const isActive = nb.id === activeNotebook.id;
                return (
                  <button
                    key={nb.id}
                    type="button"
                    className={`notebook-option ${isActive ? 'is-active' : ''} notebook-accent-${nb.id}`}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => handleChooseNotebook(nb.id)}
                  >
                    <span className="notebook-option-icon">
                      <NotebookIcon icon={nb.icon} size={18} />
                    </span>
                    <span className="notebook-option-body">
                      <span className="notebook-option-top">
                        <span className="notebook-option-title">{nb.title}</span>
                        <span className="notebook-option-badge">{nb.badge}</span>
                      </span>
                      <span className="notebook-option-sub">{nb.subtitle}</span>
                      <span className="notebook-option-pages">{nb.pageCount} tutorial pages</span>
                    </span>
                    {isActive && (
                      <span className="notebook-option-check" aria-hidden="true">
                        <Check size={16} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="top-bar-right">
          <button
            type="button"
            className="search-trigger"
            onClick={onOpenSearch}
            aria-label="Search documentation"
          >
            <Search size={15} aria-hidden="true" />
            <span className="search-trigger-placeholder">Search tutorials, flags, commands...</span>
            <kbd className="search-kbd">Ctrl K</kbd>
          </button>

          <button
            type="button"
            className="icon-btn bookmarks-trigger"
            popoverTarget="bookmarks-popover"
            aria-label={`Saved bookmarks (${bookmarkedPages.length})`}
            title="Saved bookmarks"
          >
            <Bookmark size={17} aria-hidden="true" />
            {bookmarkedPages.length > 0 && (
              <span className="icon-badge">{bookmarkedPages.length}</span>
            )}
          </button>

          <div
            ref={bookmarksPopoverRef}
            id="bookmarks-popover"
            {...({ popover: 'auto' } as React.HTMLAttributes<HTMLDivElement>)}
            className="anchored-popover bookmarks-popover"
          >
            <div className="popover-header">
              <span className="popover-kicker">Saved Pages</span>
              <span className="popover-meta">{bookmarkedPages.length}</span>
            </div>
            {bookmarkedPages.length === 0 ? (
              <div className="popover-empty">
                Bookmark any tutorial page to pin it here for quick lab access.
              </div>
            ) : (
              <ul className="bookmarks-list">
                {bookmarkedPages.map((p) => (
                  <li key={p.id} className="bookmark-item">
                    <button
                      type="button"
                      className="bookmark-link"
                      onClick={() => handleJumpBookmark(p.id)}
                    >
                      <span className="bookmark-title">{p.title}</span>
                      <span className="bookmark-nb">{p.notebookTitle}</span>
                    </button>
                    <button
                      type="button"
                      className="bookmark-remove"
                      onClick={() => onRemoveBookmark(p.id)}
                      aria-label={`Remove ${p.title} from bookmarks`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            className="icon-btn theme-toggle-btn"
            onClick={onToggleTheme}
            title="Toggle color theme"
          >
            <span className="theme-option-to-dark">
              <Moon size={17} aria-hidden="true" />
              <span className="sr-only">Switch to dark theme</span>
            </span>
            <span className="theme-option-to-light">
              <Sun size={17} aria-hidden="true" />
              <span className="sr-only">Switch to light theme</span>
            </span>
          </button>
        </div>
      </div>

      {/* Subtle reading progress indicator */}
      <div className="reading-progress-track" aria-hidden="true">
        <div
          className="reading-progress-fill"
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, readingProgress))})` }}
        />
      </div>
    </header>
  );
};
