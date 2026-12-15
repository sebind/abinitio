import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCode2,
  List,
  Printer,
} from 'lucide-react';
import type { PageData } from '../types/docs';

interface TableOfContentsProps {
  page: PageData;
  isCompleted: boolean;
  isBookmarked: boolean;
  onToggleComplete: () => void;
  onToggleBookmark: () => void;
}

export const TableOfContents: React.FC<TableOfContentsProps> = ({
  page,
  isCompleted,
  isBookmarked,
  onToggleComplete,
  onToggleBookmark,
}) => {
  const [activeId, setActiveId] = useState<string>(page.toc[0]?.id || '');
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    setActiveId(page.toc[0]?.id || '');
    if (page.toc.length === 0) return;

    const elements = page.toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-80px 0px -65% 0px',
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [page]);

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(page.rawMarkdown);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // ignore
    }
  };

  const namedCodeFiles = page.codeFiles.filter((f) => f.hasExplicitTitle);

  return (
    <aside className="toc-rail" aria-label="On this page">
      <div className="toc-sticky">
        {page.toc.length > 0 && (
          <div className="toc-section">
            <div className="toc-heading">
              <List size={14} aria-hidden="true" />
              <span>On this page</span>
            </div>
            <ul className="toc-list">
              {page.toc.map((item) => (
                <li
                  key={item.id}
                  className={`toc-item toc-level-${item.level} ${activeId === item.id ? 'is-active' : ''}`}
                >
                  <a
                    href={`#${item.id}`}
                    className="toc-link"
                    onClick={(e) => {
                      e.preventDefault();
                      jumpTo(item.id);
                    }}
                  >
                    {item.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {namedCodeFiles.length > 0 && (
          <div className="toc-section toc-files-section">
            <div className="toc-heading">
              <FileCode2 size={14} aria-hidden="true" />
              <span>Input Files ({namedCodeFiles.length})</span>
            </div>
            <ul className="toc-files-list">
              {namedCodeFiles.map((file) => (
                <li key={file.id}>
                  <button
                    type="button"
                    className="toc-file-btn"
                    onClick={() => jumpTo(file.id)}
                  >
                    <span className="toc-file-name">{file.title}</span>
                    <span className="toc-file-lines">{file.lineCount}L</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="toc-section toc-actions-section">
          <div className="toc-heading">Page Tools</div>
          <div className="toc-actions">
            <button
              type="button"
              className={`toc-action-btn ${isCompleted ? 'is-active' : ''}`}
              onClick={onToggleComplete}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>{isCompleted ? 'Completed' : 'Mark as completed'}</span>
            </button>

            <button
              type="button"
              className={`toc-action-btn ${isBookmarked ? 'is-active' : ''}`}
              onClick={onToggleBookmark}
            >
              <Bookmark size={14} aria-hidden="true" />
              <span>{isBookmarked ? 'Bookmarked' : 'Bookmark page'}</span>
            </button>

            <button
              type="button"
              className="toc-action-btn"
              onClick={handleCopyMarkdown}
            >
              {copiedMd ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{copiedMd ? 'Markdown copied!' : 'Copy as Markdown'}</span>
            </button>

            <button
              type="button"
              className="toc-action-btn"
              onClick={() => window.print()}
            >
              <Printer size={14} aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>

            <a
              href={page.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="toc-action-btn"
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>View source GitBook</span>
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
};
