import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Filter,
  FlaskConical,
  X,
} from 'lucide-react';
import type { NavNode, Notebook } from '../types/docs';

interface SidebarProps {
  notebooks: Notebook[];
  activeNotebook: Notebook;
  activePageId: string;
  completedPages: Set<string>;
  onSelectPage: (pageId: string) => void;
  onSelectNotebook: (notebookId: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function collectAncestorIds(nodes: NavNode[], targetId: string, path: string[] = []): string[] | null {
  for (const node of nodes) {
    if (node.id === targetId) return path;
    if (node.children.length > 0) {
      const found = collectAncestorIds(node.children, targetId, [...path, node.id]);
      if (found) return found;
    }
  }
  return null;
}

function filterNavTree(nodes: NavNode[], query: string): NavNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  const result: NavNode[] = [];
  for (const node of nodes) {
    const childMatches = filterNavTree(node.children, q);
    const selfMatch =
      node.title.toLowerCase().includes(q) ||
      (node.description && node.description.toLowerCase().includes(q));
    if (selfMatch || childMatches.length > 0) {
      result.push({
        ...node,
        children: childMatches,
      });
    }
  }
  return result;
}

interface TreeBranchProps {
  nodes: NavNode[];
  depth: number;
  activePageId: string;
  expandedIds: Set<string>;
  forceExpand: boolean;
  completedPages: Set<string>;
  onToggleExpand: (id: string) => void;
  onSelectPage: (id: string) => void;
}

const TreeBranch: React.FC<TreeBranchProps> = ({
  nodes,
  depth,
  activePageId,
  expandedIds,
  forceExpand,
  completedPages,
  onToggleExpand,
  onSelectPage,
}) => {
  return (
    <ul className={`nav-tree depth-${depth}`}>
      {nodes.map((node) => {
        const hasChildren = node.children.length > 0;
        const isActive = node.id === activePageId;
        const isExpanded = forceExpand || expandedIds.has(node.id);
        const isCompleted = completedPages.has(node.id);

        return (
          <li key={node.id} className="nav-tree-item">
            <div className={`nav-row ${isActive ? 'is-active' : ''}`}>
              <a
                href={`#/${node.id}`}
                className="nav-link"
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectPage(node.id);
                  if (hasChildren && !expandedIds.has(node.id)) {
                    onToggleExpand(node.id);
                  }
                }}
              >
                <span className="nav-link-text">{node.title}</span>
                {isCompleted && (
                  <CheckCircle2
                    size={13}
                    className="nav-done-icon"
                    aria-label="Completed"
                  />
                )}
              </a>
              {hasChildren && (
                <button
                  type="button"
                  className={`nav-expand-btn ${isExpanded ? 'is-open' : ''}`}
                  onClick={() => onToggleExpand(node.id)}
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${node.title}`}
                >
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            {hasChildren && isExpanded && (
              <TreeBranch
                nodes={node.children}
                depth={depth + 1}
                activePageId={activePageId}
                expandedIds={expandedIds}
                forceExpand={forceExpand}
                completedPages={completedPages}
                onToggleExpand={onToggleExpand}
                onSelectPage={onSelectPage}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  notebooks,
  activeNotebook,
  activePageId,
  completedPages,
  onSelectPage,
  onSelectNotebook,
  mobileOpen,
  onCloseMobile,
}) => {
  const [filterText, setFilterText] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    // Auto-expand top-level folders like Hands-on and PWTK-workflows for easy discovery
    for (const node of activeNotebook.tree) {
      if (node.children.length > 0) initial.add(node.id);
    }
    return initial;
  });

  // Expand ancestors whenever active page or notebook changes
  useEffect(() => {
    const ancestors = collectAncestorIds(activeNotebook.tree, activePageId) || [];
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const node of activeNotebook.tree) {
        if (node.children.length > 0 && node.title.toLowerCase() === 'hands-on') {
          next.add(node.id);
        }
      }
      for (const id of ancestors) next.add(id);
      return next;
    });
  }, [activeNotebook, activePageId]);

  const filteredTree = useMemo(
    () => filterNavTree(activeNotebook.tree, filterText),
    [activeNotebook.tree, filterText]
  );

  const completedInNotebook = useMemo(
    () => activeNotebook.flatOrder.filter((id) => completedPages.has(id)).length,
    [activeNotebook, completedPages]
  );

  const handleToggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Mobile native <dialog> navigation drawer (following Modern Web Guidance)
  const drawerRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet) return;

    if (mobileOpen && !dialog.open) {
      dialog.showModal();
      const openScroll = async () => {
        if (!CSS.supports('scroll-initial-target', 'nearest')) {
          scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' as ScrollBehavior });
          await new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r()))
          );
        }
        scroller.scrollTo({ left: 0, behavior: 'auto' });
      };
      openScroll();
    } else if (!mobileOpen && dialog.open) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
      const fallbackTimer = window.setTimeout(() => {
        if (dialog.open) dialog.close();
      }, 320);
      return () => window.clearTimeout(fallbackTimer);
    }
  }, [mobileOpen]);

  useEffect(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet) return;

    const visibleThreshold = Math.max(0.01, 1 / Math.max(320, window.innerWidth));
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close();
          onCloseMobile();
        }
      },
      { root: dialog, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    const onScrollFallback = () => {
      if (!CSS.supports('animation-timeline: scroll()') && sheet.offsetWidth > 0) {
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
        dialog.style.setProperty('--drawer-backdrop', String(ratio));
      }
    };
    scroller.addEventListener('scroll', onScrollFallback, { passive: true });

    const onCancel = (e: Event) => {
      if (e.cancelable) {
        e.preventDefault();
        onCloseMobile();
      }
    };
    dialog.addEventListener('cancel', onCancel);

    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', onScrollFallback);
      dialog.removeEventListener('cancel', onCancel);
    };
  }, [onCloseMobile]);

  const sidebarBody = (isMobile: boolean) => (
    <div className="sidebar-body">
      {isMobile && (
        <div className="mobile-nb-switcher">
          <div className="mobile-nb-label">Notebook</div>
          <div className="mobile-nb-pills">
            {notebooks.map((nb) => (
              <button
                key={nb.id}
                type="button"
                className={`mobile-nb-pill ${nb.id === activeNotebook.id ? 'is-active' : ''}`}
                onClick={() => onSelectNotebook(nb.id)}
              >
                {nb.icon === 'atom' ? (
                  <Atom size={14} aria-hidden="true" />
                ) : nb.icon === 'molecules' ? (
                  <FlaskConical size={14} aria-hidden="true" />
                ) : (
                  <BookOpen size={14} aria-hidden="true" />
                )}
                <span>{nb.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="sidebar-filter">
        <Filter size={14} className="sidebar-filter-icon" aria-hidden="true" />
        <input
          type="text"
          role="searchbox"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder={`Filter ${activeNotebook.title}...`}
          aria-label={`Filter pages in ${activeNotebook.title}`}
          className="sidebar-filter-input"
        />
        {filterText && (
          <button
            type="button"
            className="sidebar-filter-clear"
            onClick={() => setFilterText('')}
            aria-label="Clear filter"
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {completedInNotebook > 0 && (
        <div className="sidebar-progress">
          <div className="sidebar-progress-top">
            <span>Notebook progress</span>
            <span>
              {completedInNotebook}/{activeNotebook.pageCount}
            </span>
          </div>
          <div className="sidebar-progress-bar">
            <div
              className="sidebar-progress-fill"
              style={{
                width: `${Math.round((completedInNotebook / activeNotebook.pageCount) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      <nav className="sidebar-nav" aria-label={`${activeNotebook.title} navigation`}>
        {filteredTree.length === 0 ? (
          <p className="sidebar-empty">No pages match “{filterText}”.</p>
        ) : (
          <TreeBranch
            nodes={filteredTree}
            depth={0}
            activePageId={activePageId}
            expandedIds={expandedIds}
            forceExpand={filterText.trim().length > 0}
            completedPages={completedPages}
            onToggleExpand={handleToggleExpand}
            onSelectPage={(id) => {
              onSelectPage(id);
              if (isMobile) onCloseMobile();
            }}
          />
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="desktop-sidebar" aria-label="Notebook sidebar">
        {sidebarBody(false)}
      </aside>

      {/* Mobile swipeable navigation drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        className="nav-drawer"
        aria-label="Navigation drawer"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            onCloseMobile();
          }
        }}
      >
        <div ref={scrollerRef} className="nav-drawer-scroller">
          <nav ref={sheetRef} className="nav-drawer-sheet" aria-label="Mobile navigation">
            <div className="nav-drawer-header">
              <span className="nav-drawer-title">LASER Docs</span>
              <button
                type="button"
                className="icon-btn"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                autoFocus
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {sidebarBody(true)}
          </nav>
        </div>
      </dialog>
    </>
  );
};
