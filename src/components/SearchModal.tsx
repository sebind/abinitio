import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Code2, FileText, Search, X } from 'lucide-react';
import type { Notebook, PageData } from '../types/docs';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  notebooks: Notebook[];
  activeNotebookId: string;
  pages: Record<string, PageData>;
  onSelectPage: (pageId: string) => void;
}

interface SearchHit {
  page: PageData;
  score: number;
  snippet: string;
  matchedInCode: boolean;
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSnippet(text: string, query: string): string {
  const lower = text.toLowerCase();
  const qLower = query.toLowerCase();
  const idx = lower.indexOf(qLower);
  if (idx === -1) return text.slice(0, 140) + (text.length > 140 ? '…' : '');
  const start = Math.max(0, idx - 52);
  const end = Math.min(text.length, idx + qLower.length + 95);
  return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

function renderHighlighted(text: string, query: string) {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (terms.length === 0) return text;
  const regex = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark key={i} className="search-mark">
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  notebooks,
  activeNotebookId,
  pages,
  onSelectPage,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'all' | string>('all');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      setSelectedIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback for browsers without native `closedby="any"` (per Modern Web Guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onCloseEvent = () => onClose();
    dialog.addEventListener('close', onCloseEvent);

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      return () => {
        dialog.removeEventListener('close', onCloseEvent);
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', onCloseEvent);
    };
  }, [onClose]);

  const allPagesList = useMemo(() => Object.values(pages), [pages]);

  const results: SearchHit[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered =
      scope === 'all' ? allPagesList : allPagesList.filter((p) => p.notebookId === scope);

    if (!q) {
      // Show quick-start highlights from active notebook first
      return filtered
        .sort((a, b) => {
          const aActive = a.notebookId === activeNotebookId ? 0 : 1;
          const bActive = b.notebookId === activeNotebookId ? 0 : 1;
          return aActive - bActive;
        })
        .slice(0, 10)
        .map((page) => ({
          page,
          score: 1,
          snippet: page.description || page.searchText.slice(0, 130) + '…',
          matchedInCode: false,
        }));
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const hits: SearchHit[] = [];

    for (const page of filtered) {
      const titleLow = page.title.toLowerCase();
      const descLow = page.description.toLowerCase();
      const tocText = page.toc.map((t) => t.text.toLowerCase()).join(' ');
      const fileText = page.codeFiles.map((f) => f.title.toLowerCase()).join(' ');
      const bodyLow = page.searchText.toLowerCase();

      let score = 0;
      let matchedAll = true;
      for (const term of terms) {
        let termScore = 0;
        if (titleLow.includes(term)) termScore += 18;
        if (titleLow.startsWith(term)) termScore += 10;
        if (fileText.includes(term)) termScore += 14;
        if (tocText.includes(term)) termScore += 10;
        if (descLow.includes(term)) termScore += 8;
        if (bodyLow.includes(term)) termScore += 4;
        if (termScore === 0) {
          matchedAll = false;
          break;
        }
        score += termScore;
      }

      if (matchedAll && score > 0) {
        if (page.notebookId === activeNotebookId) score += 2;
        hits.push({
          page,
          score,
          snippet: buildSnippet(page.searchText, terms[0]),
          matchedInCode: fileText.includes(terms[0]),
        });
      }
    }

    return hits.sort((a, b) => b.score - a.score).slice(0, 24);
  }, [query, scope, allPagesList, activeNotebookId]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, scope]);

  const choose = (pageId: string) => {
    onSelectPage(pageId);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[selectedIdx]) {
      e.preventDefault();
      choose(results[selectedIdx].page.id);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="search-dialog"
      aria-labelledby="search-modal-title"
      {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
    >
      <div className="search-shell" onKeyDown={handleKeyDown}>
        <h1 id="search-modal-title" className="sr-only">
          Search LASER Docs
        </h1>
        <div className="search-input-row">
          <Search size={18} className="search-input-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="searchbox"
            aria-label="Search documentation"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tutorials, QE parameters (ecutwfc, ibrav), GROMACS commands..."
            className="search-modal-input"
            autoFocus
          />
          {query && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="search-close-btn"
            onClick={onClose}
            aria-label="Close search"
          >
            Esc
          </button>
        </div>

        <div className="search-scope-bar" role="group" aria-label="Filter search by notebook">
          <button
            type="button"
            className={`scope-pill ${scope === 'all' ? 'is-active' : ''}`}
            onClick={() => setScope('all')}
          >
            All Notebooks ({allPagesList.length})
          </button>
          {notebooks.map((nb) => (
            <button
              key={nb.id}
              type="button"
              className={`scope-pill ${scope === nb.id ? 'is-active' : ''}`}
              onClick={() => setScope(nb.id)}
            >
              {nb.title} ({nb.pageCount})
            </button>
          ))}
        </div>

        <div className="search-results">
          {results.length === 0 ? (
            <div className="search-empty">
              <p>No pages matched “{query}”.</p>
              <p className="search-empty-sub">
                Try searching for <code>scf</code>, <code>ecutwfc</code>, <code>dos</code>,{' '}
                <code>phonon</code>, <code>bader</code>, <code>pwtk</code>, or <code>acpype</code>.
              </p>
            </div>
          ) : (
            <ul className="search-list" role="listbox" aria-label="Search results">
              {results.map((hit, idx) => (
                <li key={hit.page.id} role="option" aria-selected={idx === selectedIdx}>
                  <button
                    type="button"
                    className={`search-hit ${idx === selectedIdx ? 'is-selected' : ''}`}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => choose(hit.page.id)}
                  >
                    <span className="search-hit-icon" aria-hidden="true">
                      {hit.matchedInCode ? <Code2 size={16} /> : <FileText size={16} />}
                    </span>
                    <span className="search-hit-body">
                      <span className="search-hit-top">
                        <span className="search-hit-title">
                          {renderHighlighted(hit.page.title, query)}
                        </span>
                        <span className={`search-hit-nb nb-${hit.page.notebookId}`}>
                          {hit.page.notebookTitle}
                        </span>
                      </span>
                      <span className="search-hit-snippet">
                        {renderHighlighted(hit.snippet, query)}
                      </span>
                    </span>
                    <ArrowRight size={15} className="search-hit-arrow" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="search-footer">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> to navigate
          </span>
          <span>
            <kbd>Enter</kbd> to open
          </span>
          <span>
            <kbd>Esc</kbd> to close
          </span>
        </div>
      </div>
    </dialog>
  );
};
