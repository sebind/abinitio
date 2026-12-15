import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCode2,
  Hash,
  Pencil,
  RotateCcw,
  Terminal,
  WrapText,
} from 'lucide-react';
import type { CodeBlockData } from '../types/docs';
import { getLangLabel, getSuggestedFilename, highlightCode } from '../utils/highlight';

interface CodeBlockProps {
  block: CodeBlockData;
}

const COLLAPSE_THRESHOLD = 32;

export const CodeBlock: React.FC<CodeBlockProps> = ({ block }) => {
  const [copied, setCopied] = useState(false);
  const [showLineNumbers, setShowLineNumbers] = useState(
    block.lineNumbers || block.lang === 'qe' || block.lang === 'mdp' || block.code.split('\n').length >= 10
  );
  const [wrapLines, setWrapLines] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedCode, setEditedCode] = useState(block.code);
  const [collapsed, setCollapsed] = useState(false);

  const activeCode = editedCode;
  const isDirty = editedCode !== block.code;
  const lines = useMemo(() => activeCode.split('\n'), [activeCode]);
  const isLong = lines.length > COLLAPSE_THRESHOLD;

  const highlightedLines = useMemo(() => {
    const html = highlightCode(activeCode, block.lang);
    return html.split('\n');
  }, [activeCode, block.lang]);

  const highlightSet = useMemo(() => new Set(block.highlightLines), [block.highlightLines]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = activeCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const filename = getSuggestedFilename(block.title, block.lang);
    const blob = new Blob([activeCode + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setEditedCode(block.code);
  };

  const isTerminal = block.lang === 'bash';
  const langLabel = getLangLabel(block.lang);
  const displayTitle = block.title || (isTerminal ? 'Terminal' : langLabel);

  return (
    <div
      id={block.id}
      className={`code-card ${wrapLines ? 'is-wrapped' : ''} ${isEditing ? 'is-editing' : ''}`}
    >
      <div className="code-header">
        <div className="code-header-left">
          <span className="code-file-icon" aria-hidden="true">
            {isTerminal ? <Terminal size={14} /> : <FileCode2 size={14} />}
          </span>
          <span className="code-title" title={displayTitle}>
            {displayTitle}
          </span>
          {block.title && <span className="code-lang-pill">{langLabel}</span>}
          {isDirty && <span className="code-modified-pill">Modified</span>}
        </div>

        <div className="code-toolbar" role="toolbar" aria-label="Code block actions">
          {isDirty && (
            <button
              type="button"
              className="code-action-btn"
              onClick={handleReset}
              title="Reset to original code"
              aria-label="Reset to original code"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span className="code-action-label">Reset</span>
            </button>
          )}

          <button
            type="button"
            className={`code-action-btn ${isEditing ? 'is-active' : ''}`}
            onClick={() => {
              setCollapsed(false);
              setIsEditing((v) => !v);
            }}
            title={isEditing ? 'Done editing' : 'Customize parameters before copying'}
            aria-pressed={isEditing}
          >
            <Pencil size={13} aria-hidden="true" />
            <span className="code-action-label">{isEditing ? 'Preview' : 'Edit'}</span>
          </button>

          <button
            type="button"
            className={`code-action-btn ${showLineNumbers ? 'is-active' : ''}`}
            onClick={() => setShowLineNumbers((v) => !v)}
            title="Toggle line numbers"
            aria-pressed={showLineNumbers}
            aria-label="Toggle line numbers"
          >
            <Hash size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`code-action-btn ${wrapLines ? 'is-active' : ''}`}
            onClick={() => setWrapLines((v) => !v)}
            title="Toggle word wrap"
            aria-pressed={wrapLines}
            aria-label="Toggle word wrap"
          >
            <WrapText size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="code-action-btn"
            onClick={handleDownload}
            title={`Download ${getSuggestedFilename(block.title, block.lang)}`}
            aria-label={`Download ${getSuggestedFilename(block.title, block.lang)}`}
          >
            <Download size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`code-action-btn code-copy-btn ${copied ? 'is-copied' : ''}`}
            onClick={handleCopy}
            aria-label={copied ? 'Copied to clipboard' : 'Copy code'}
          >
            {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
            <span className="code-action-label">{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="code-editor-wrap">
          <div className="code-editor-hint">
            Edit parameters directly (e.g. <code>pseudo_dir</code>, <code>prefix</code>,{' '}
            <code>ecutwfc</code>) — Copy &amp; Download will use your customized version.
          </div>
          <textarea
            className="code-editor-textarea"
            value={editedCode}
            onChange={(e) => setEditedCode(e.target.value)}
            rows={Math.min(28, Math.max(4, lines.length + 1))}
            spellCheck={false}
            aria-label={`Edit ${displayTitle}`}
          />
        </div>
      ) : (
        <div className={`code-body ${collapsed ? 'is-collapsed' : ''}`}>
          <pre className={`code-pre language-${block.lang}`}>
            <code className="code-grid">
              {highlightedLines.map((lineHtml, idx) => {
                const lineNum = idx + 1;
                const isHighlighted = highlightSet.has(lineNum);
                return (
                  <span
                    key={idx}
                    className={`code-line ${isHighlighted ? 'is-highlighted' : ''}`}
                  >
                    {showLineNumbers && (
                      <span className="code-line-num" aria-hidden="true">
                        {lineNum}
                      </span>
                    )}
                    <span
                      className="code-line-content"
                      dangerouslySetInnerHTML={{ __html: lineHtml || '&nbsp;' }}
                    />
                  </span>
                );
              })}
            </code>
          </pre>
        </div>
      )}

      {isLong && !isEditing && (
        <button
          type="button"
          className="code-collapse-bar"
          onClick={() => setCollapsed((v) => !v)}
        >
          {collapsed ? (
            <>
              <ChevronDown size={14} aria-hidden="true" />
              <span>Show all {lines.length} lines</span>
            </>
          ) : (
            <>
              <ChevronUp size={14} aria-hidden="true" />
              <span>Collapse ({lines.length} lines)</span>
            </>
          )}
        </button>
      )}
    </div>
  );
};
