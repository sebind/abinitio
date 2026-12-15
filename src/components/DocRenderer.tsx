import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Link2,
  Maximize2,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { DocBlock, FigureBlock, HintBlock, StepperBlock, TableBlock } from '../types/docs';
import { renderDisplayMath, renderMarkdownHtml } from '../utils/markdown';
import { CodeBlock } from './CodeBlock';

interface DocRendererProps {
  pageId: string;
  blocks: DocBlock[];
  completedSteps: Set<string>;
  onToggleStep: (stepKey: string) => void;
}

const HeadingRenderer: React.FC<{
  level: number;
  id: string;
  text: string;
}> = ({ level, id, text }) => {
  const [copied, setCopied] = useState(false);
  const Tag = (level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4') as 'h2' | 'h3' | 'h4';

  const handleCopyAnchor = async () => {
    const url = `${window.location.origin}${window.location.pathname}${window.location.hash.split('#section=')[0]}#section=${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  return (
    <Tag id={id} className={`doc-heading doc-h${level}`}>
      <span>{text}</span>
      <button
        type="button"
        className="heading-anchor-btn"
        onClick={handleCopyAnchor}
        aria-label={`Copy link to ${text}`}
        title={copied ? 'Link copied!' : 'Copy section link'}
      >
        {copied ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />}
      </button>
    </Tag>
  );
};

const HintRenderer: React.FC<{
  block: HintBlock;
  pageId: string;
  completedSteps: Set<string>;
  onToggleStep: (stepKey: string) => void;
}> = ({ block, pageId, completedSteps, onToggleStep }) => {
  const style = block.style || 'info';
  const icon =
    style === 'warning' ? (
      <AlertTriangle size={18} aria-hidden="true" />
    ) : style === 'danger' ? (
      <ShieldAlert size={18} aria-hidden="true" />
    ) : style === 'success' ? (
      <CheckCircle2 size={18} aria-hidden="true" />
    ) : (
      <Info size={18} aria-hidden="true" />
    );

  return (
    <aside className={`doc-hint doc-hint-${style}`} role="note">
      <div className="doc-hint-icon">{icon}</div>
      <div className="doc-hint-body">
        <DocRenderer
          pageId={pageId}
          blocks={block.blocks}
          completedSteps={completedSteps}
          onToggleStep={onToggleStep}
        />
      </div>
    </aside>
  );
};

const StepperRenderer: React.FC<{
  block: StepperBlock;
  stepperIndex: number;
  pageId: string;
  completedSteps: Set<string>;
  onToggleStep: (stepKey: string) => void;
}> = ({ block, stepperIndex, pageId, completedSteps, onToggleStep }) => {
  const doneCount = block.steps.filter((s, idx) =>
    completedSteps.has(`${pageId}::${stepperIndex}::${s.id || idx}`)
  ).length;

  return (
    <section className="doc-stepper" aria-label="Step-by-step procedure">
      <div className="stepper-header">
        <span className="stepper-label">Workflow Steps</span>
        <span className="stepper-counter">
          {doneCount} / {block.steps.length} completed
        </span>
      </div>
      <ol className="stepper-list">
        {block.steps.map((step, idx) => {
          const stepKey = `${pageId}::${stepperIndex}::${step.id || idx}`;
          const isDone = completedSteps.has(stepKey);
          return (
            <li
              key={step.id || idx}
              id={step.id}
              className={`stepper-item ${isDone ? 'is-done' : ''}`}
            >
              <div className="stepper-rail">
                <button
                  type="button"
                  className={`stepper-badge ${isDone ? 'is-done' : ''}`}
                  onClick={() => onToggleStep(stepKey)}
                  aria-pressed={isDone}
                  title={isDone ? 'Mark step incomplete' : 'Mark step complete'}
                >
                  {isDone ? <Check size={14} aria-hidden="true" /> : idx + 1}
                </button>
                {idx < block.steps.length - 1 && <div className="stepper-line" aria-hidden="true" />}
              </div>
              <div className="stepper-content">
                {step.title && (
                  <div className="stepper-title-row">
                    <h3 className="stepper-title">{step.title}</h3>
                    <button
                      type="button"
                      className={`stepper-check-pill ${isDone ? 'is-done' : ''}`}
                      onClick={() => onToggleStep(stepKey)}
                    >
                      {isDone ? 'Done' : 'Check off'}
                    </button>
                  </div>
                )}
                <div className="stepper-body">
                  <DocRenderer
                    pageId={pageId}
                    blocks={step.blocks}
                    completedSteps={completedSteps}
                    onToggleStep={onToggleStep}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

const MathBlockRenderer: React.FC<{ formula: string }> = ({ formula }) => {
  const [copied, setCopied] = useState(false);
  const html = renderDisplayMath(formula);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formula);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="doc-math-block">
      <div className="doc-math-render" dangerouslySetInnerHTML={{ __html: html }} />
      <button
        type="button"
        className="math-copy-btn"
        onClick={handleCopy}
        title="Copy LaTeX formula"
      >
        {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
        <span>{copied ? 'Copied' : 'LaTeX'}</span>
      </button>
    </div>
  );
};

const ResponsiveTableRenderer: React.FC<{ block: TableBlock }> = ({ block }) => {
  const cssVars: Record<string, string> = {};
  block.headers.forEach((h, i) => {
    cssVars[`--col-label-${i + 1}`] = `"${h.replace(/"/g, '\\"')}"`;
  });

  return (
    <div className="table-wrapper" tabIndex={0} role="region" aria-label="Reference table">
      <table className="doc-table" style={cssVars as React.CSSProperties}>
        <thead>
          <tr>
            {block.headers.map((h, i) => (
              <th
                key={i}
                scope="col"
                dangerouslySetInnerHTML={{ __html: renderMarkdownHtml(h) }}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) =>
                ci === 0 ? (
                  <th
                    key={ci}
                    scope="row"
                    dangerouslySetInnerHTML={{ __html: renderMarkdownHtml(cell) }}
                  />
                ) : (
                  <td
                    key={ci}
                    data-label={block.headers[ci] || ''}
                    dangerouslySetInnerHTML={{ __html: renderMarkdownHtml(cell) }}
                  />
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const FigureRenderer: React.FC<{ block: FigureBlock }> = ({ block }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resolvedSrc = block.src.startsWith('/')
    ? `${import.meta.env.BASE_URL}${block.src.slice(1)}`
    : block.src;

  const openLightbox = () => {
    dialogRef.current?.showModal();
  };

  return (
    <figure className="doc-figure">
      <div className="doc-figure-frame">
        <img
          src={resolvedSrc}
          alt={block.alt || 'Equation or scientific diagram'}
          style={block.width ? { maxWidth: `${Math.max(block.width, 220)}px` } : undefined}
          loading="lazy"
          onClick={openLightbox}
          className="doc-figure-img"
        />
        <button
          type="button"
          className="figure-zoom-btn"
          onClick={openLightbox}
          aria-label="Zoom image"
          title="Zoom image"
        >
          <Maximize2 size={14} aria-hidden="true" />
        </button>
      </div>
      {block.caption && <figcaption className="doc-figcaption">{block.caption}</figcaption>}

      <dialog
        ref={dialogRef}
        className="lightbox-dialog"
        aria-label={block.alt || 'Zoomed image'}
        {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            dialogRef.current?.close();
          }
        }}
      >
        <div className="lightbox-content">
          <button
            type="button"
            className="lightbox-close-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close zoomed image"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
          <img
            src={resolvedSrc}
            alt={block.alt || 'Zoomed diagram'}
            className="lightbox-img"
          />
        </div>
      </dialog>
    </figure>
  );
};

export const DocRenderer: React.FC<DocRendererProps> = ({
  pageId,
  blocks,
  completedSteps,
  onToggleStep,
}) => {
  return (
    <>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading':
            return (
              <HeadingRenderer
                key={`${block.id}-${idx}`}
                level={block.level}
                id={block.id}
                text={block.text}
              />
            );

          case 'markdown':
            return (
              <div
                key={idx}
                className="doc-prose"
                dangerouslySetInnerHTML={{ __html: renderMarkdownHtml(block.content) }}
              />
            );

          case 'code':
            return <CodeBlock key={`${block.id}-${idx}`} block={block} />;

          case 'stepper':
            return (
              <StepperRenderer
                key={idx}
                block={block}
                stepperIndex={idx}
                pageId={pageId}
                completedSteps={completedSteps}
                onToggleStep={onToggleStep}
              />
            );

          case 'hint':
            return (
              <HintRenderer
                key={idx}
                block={block}
                pageId={pageId}
                completedSteps={completedSteps}
                onToggleStep={onToggleStep}
              />
            );

          case 'details':
            return (
              <details key={idx} className="doc-details">
                <summary className="doc-details-summary">{block.summary}</summary>
                <div className="doc-details-body">
                  <DocRenderer
                    pageId={pageId}
                    blocks={block.blocks}
                    completedSteps={completedSteps}
                    onToggleStep={onToggleStep}
                  />
                </div>
              </details>
            );

          case 'math':
            return <MathBlockRenderer key={idx} formula={block.formula} />;

          case 'table':
            return <ResponsiveTableRenderer key={idx} block={block} />;

          case 'figure':
            return <FigureRenderer key={idx} block={block} />;

          default:
            return null;
        }
      })}
    </>
  );
};
