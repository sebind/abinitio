import { marked } from 'marked';
import katex from 'katex';

// Configure marked for safe, clean GFM prose rendering
const renderer = new marked.Renderer();

renderer.link = function ({ href, title, tokens }) {
  const text = this.parser.parseInline(tokens);
  const safeHref = href || '#';
  const isExternal = /^https?:\/\//i.test(safeHref);
  const titleAttr = title ? ` title="${title.replace(/"/g, '&quot;')}"` : '';
  const extra = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a href="${safeHref}"${titleAttr}${extra}>${text}</a>`;
};

marked.setOptions({
  gfm: true,
  breaks: false,
  renderer,
});

export function renderInlineMathInText(md: string): string {
  // Replace inline LaTeX math like $\Gamma$ or $\Delta G$ while avoiding inline code spans
  const codeSpans: string[] = [];
  const protectedMd = md.replace(/`[^`]+`/g, (match) => {
    codeSpans.push(match);
    return `\u0000CODE${codeSpans.length - 1}\u0000`;
  });

  const withMath = protectedMd.replace(
    /\$(?!\s)([^$\n]+?)(?<!\s)\$/g,
    (full, expr: string) => {
      // Only treat as math if it contains a LaTeX command or math syntax (not shell vars)
      if (!/\\[A-Za-z]+|\^|_|\{|\}/.test(expr)) {
        return full;
      }
      try {
        return katex.renderToString(expr.replace(/\\\*/g, '*'), {
          throwOnError: false,
          displayMode: false,
        });
      } catch {
        return full;
      }
    }
  );

  return withMath.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)]);
}

export function renderMarkdownHtml(md: string): string {
  const withMath = renderInlineMathInText(md);
  return marked.parse(withMath, { async: false }) as string;
}

export function renderDisplayMath(formula: string): string {
  try {
    return katex.renderToString(formula, {
      throwOnError: false,
      displayMode: true,
    });
  } catch {
    return `<pre class="math-fallback">${formula}</pre>`;
  }
}
