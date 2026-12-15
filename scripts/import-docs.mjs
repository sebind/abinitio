import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const GITBOOK_BASE = 'https://laser-5.gitbook.io/laser-docs';
const publicImagesDir = path.join(projectRoot, 'public', 'images');
const outDataDir = path.join(projectRoot, 'src', 'data');

fs.mkdirSync(publicImagesDir, { recursive: true });
fs.mkdirSync(outDataDir, { recursive: true });

async function loadSectionsAndPages() {
  const llmsRes = await fetch(`${GITBOOK_BASE}/llms.txt`);
  if (!llmsRes.ok) throw new Error(`Failed to fetch llms.txt: HTTP ${llmsRes.status}`);
  const llms = await llmsRes.text();

  const sections = [];
  let currentSection = null;
  for (const line of llms.split('\n')) {
    const secMatch = line.match(/^##\s+(.+)$/);
    if (secMatch) {
      currentSection = { name: secMatch[1].trim(), pages: [] };
      sections.push(currentSection);
      continue;
    }
    const pageMatch = line.match(/^(\s*)-\s+\[([^\]]+)\]\((https:\/\/[^)]+\.md)\)(?::\s*(.*))?$/);
    if (pageMatch && currentSection) {
      currentSection.pages.push({
        indent: pageMatch[1].length / 2,
        title: pageMatch[2],
        url: pageMatch[3],
        description: pageMatch[4] || ''
      });
    }
  }

  const allPages = sections.flatMap((s) => s.pages);
  const rawByUrl = new Map();
  for (let i = 0; i < allPages.length; i += 8) {
    const batch = allPages.slice(i, i + 8);
    await Promise.all(
      batch.map(async (p) => {
        const res = await fetch(p.url);
        if (!res.ok) throw new Error(`Failed to fetch ${p.url}: HTTP ${res.status}`);
        rawByUrl.set(p.url, await res.text());
      })
    );
  }
  return { sections, rawByUrl };
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z0-9#]+;/gi, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function unescapeGitBookText(str) {
  return str.replace(/\\([_*[\]()#+\-.!])/g, '$1');
}

function detectCodeLanguage(code, explicitLang, title) {
  const lang = (explicitLang || '').trim().toLowerCase();
  const t = (title || '').toLowerCase();

  // Check if explicit lang is actually wrong (GitBook sometimes marks QE .in files as bash)
  const isQeInput =
    /(?:^|\n)\s*&(?:control|system|electrons|ions|cell|inputpp|plot|dos|bands|projwfc|ph|inputph|q2r|matdyn|dynmat|neb|lr_input|lr_control|lr_post|lr_dav|epw|inputepw|elph|thermo_control|hubbard)\b/im.test(code) ||
    /(?:^|\n)\s*(?:ATOMIC_SPECIES|ATOMIC_POSITIONS|K_POINTS|CELL_PARAMETERS|HUBBARD)\b/.test(code);

  if (isQeInput) return 'qe';

  if (t.endsWith('.pwtk') || lang === 'tcl' || /\b(?:load_fromPWI|runPW|runPP|CONTROL\s*\{|SYSTEM\s*\{|pwo_totene|scanpar)\b/.test(code)) {
    return 'tcl';
  }
  if (
    t.endsWith('.mdp') ||
    (/^\s*integrator\s*=/m.test(code) &&
      /(?:nsteps|emtol|cutoff-scheme|coulombtype|tcoupl|pcoupl)\s*=/m.test(code))
  ) {
    return 'mdp';
  }
  if (t.endsWith('.py') || lang === 'python' || /^\s*(?:import |from .+ import |def |print\()/m.test(code)) {
    return 'python';
  }
  if (lang === 'fortran' || /\b(?:program |end program|implicit none|subroutine )\b/i.test(code)) {
    return 'fortran';
  }
  if (lang === 'yaml') {
    if (/VACUUM CHARGE|ATOMIC VOL|ACF\.dat/i.test(code + ' ' + t)) return 'text';
    return 'yaml';
  }
  if (lang === 'bash' || lang === 'sh' || lang === 'shell') {
    return 'bash';
  }
  if (/^\s*(?:\$\s*)?(?:mpirun|pw\.x|pp\.x|dos\.x|bands\.x|projwfc\.x|ph\.x|q2r\.x|matdyn\.x|dynmat\.x|epsilon\.x|yambo|gmx\b|wget |tar |cd |ls\b|mkdir |cp |mv |rm |cat |echo |export |sudo |apt |pip3? |conda |git |make |\.\/configure|chmod |awk |sed |grep |bader |pwtk |btp2 |python3? )/m.test(code)) {
    return 'bash';
  }
  if (t.endsWith('.in') || t.endsWith('.inp')) return 'qe';
  return lang || 'text';
}

// Download all remote GitBook images locally
const imageMap = new Map();
let imgCounter = 0;

async function cacheImage(rawUrl) {
  const cleanUrl = decodeHtmlEntities(rawUrl);
  if (imageMap.has(cleanUrl)) return imageMap.get(cleanUrl);
  imgCounter++;
  const ext = cleanUrl.includes('.png') ? '.png' : cleanUrl.includes('.jpg') || cleanUrl.includes('.jpeg') ? '.jpg' : '.png';
  const filename = `che-${imgCounter}${ext}`;
  const dest = path.join(publicImagesDir, filename);
  if (!fs.existsSync(dest)) {
    try {
      const res = await fetch(cleanUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(dest, buf);
      console.log(`Downloaded image -> /images/${filename} (${buf.length} bytes)`);
    } catch (e) {
      console.warn(`Failed to download image ${cleanUrl}:`, e.message);
      imageMap.set(cleanUrl, cleanUrl);
      return cleanUrl;
    }
  }
  const localPath = `/images/${filename}`;
  imageMap.set(cleanUrl, localPath);
  return localPath;
}

function stripLlmBanner(md) {
  return md.replace(
    /^>\s*For the complete documentation index, see \[llms\.txt\][^\n]*\n+/,
    ''
  );
}

function rewriteInternalLinks(md) {
  return md.replace(
    /https?:\/\/laser-5\.gitbook\.io\/laser-docs\/([^\s)"'<>]+)/g,
    (_, rawPath) => {
      const cleaned = rawPath.replace(/\.md$/, '').replace(/\/$/, '');
      if (cleaned.startsWith('gromacs/')) {
        return `#/gromacs/${cleaned.slice('gromacs/'.length)}`;
      }
      if (cleaned === 'gromacs') {
        return '#/gromacs/gromacs';
      }
      return `#/quantum-espresso/${cleaned}`;
    }
  );
}

function cleanPageMarkdown(raw) {
  let md = raw.replace(/\r\n/g, '\n');
  // Replace stray \r followed by backslash or space (artifact from PDF copy-paste in original GitBook)
  md = md.replace(/\r\\\n/g, ' ');
  md = md.replace(/\r/g, ' ');
  md = stripLlmBanner(md);
  // Decode &#x20; outside code blocks
  md = md.replace(/&#x20;/g, ' ');
  md = rewriteInternalLinks(md);
  return md.trim();
}

// Extract footnotes at the bottom of the page
function extractFootnotes(md) {
  const footnotes = {};
  const lines = md.split('\n');
  const kept = [];
  for (let i = 0; i < lines.length; i++) {
    const fnMatch = lines[i].match(/^\[\^([^\]]+)\]:\s*(.*)$/);
    if (fnMatch) {
      const id = fnMatch[1];
      const text = fnMatch[2].trim();
      footnotes[id] = text;
    } else {
      kept.push(lines[i]);
    }
  }
  return { md: kept.join('\n').trim(), footnotes };
}

// Parse a markdown segment into structured blocks
async function parseBlocks(text, ctx) {
  const blocks = [];
  const lines = text.split('\n');
  let i = 0;
  let mdBuf = [];

  function flushMd() {
    const chunk = mdBuf.join('\n').trim();
    mdBuf = [];
    if (!chunk) return;
    // Split out headings, display math, tables, and standalone figures from markdown chunk
    splitRichMarkdown(chunk, blocks, ctx);
  }

  while (i < lines.length) {
    const line = lines[i];

    // 1. {% stepper %} ... {% endstepper %}
    if (/^\s*\{%\s*stepper\s*%\}\s*$/.test(line)) {
      flushMd();
      i++;
      const steps = [];
      let currentStepLines = null;
      while (i < lines.length && !/^\s*\{%\s*endstepper\s*%\}\s*$/.test(lines[i])) {
        if (/^\s*\{%\s*step\s*%\}\s*$/.test(lines[i])) {
          currentStepLines = [];
          i++;
          continue;
        }
        if (/^\s*\{%\s*endstep\s*%\}\s*$/.test(lines[i])) {
          if (currentStepLines !== null) {
            const stepText = currentStepLines.join('\n').trim();
            const stepBlocks = await parseBlocks(stepText, ctx);
            // Extract first heading in step as step title if present
            let stepTitle = '';
            let stepId = '';
            if (stepBlocks.length > 0 && stepBlocks[0].type === 'heading') {
              stepTitle = stepBlocks[0].text;
              stepId = stepBlocks[0].id;
              stepBlocks.shift();
            }
            steps.push({
              id: stepId || ctx.uniqueId(`step-${steps.length + 1}`),
              title: stepTitle,
              blocks: stepBlocks
            });
            currentStepLines = null;
          }
          i++;
          continue;
        }
        if (currentStepLines !== null) {
          currentStepLines.push(lines[i]);
        }
        i++;
      }
      if (i < lines.length) i++; // skip endstepper
      blocks.push({ type: 'stepper', steps });
      continue;
    }

    // 2. {% hint style="..." %} ... {% endhint %}
    const hintStart = line.match(/^\s*\{%\s*hint\s+style="([^"]+)"\s*%\}\s*$/);
    if (hintStart) {
      flushMd();
      const style = hintStart[1];
      i++;
      const inner = [];
      while (i < lines.length && !/^\s*\{%\s*endhint\s*%\}\s*$/.test(lines[i])) {
        inner.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const innerBlocks = await parseBlocks(inner.join('\n').trim(), ctx);
      blocks.push({ type: 'hint', style, blocks: innerBlocks });
      continue;
    }

    // 3. {% code ... %} ... {% endcode %}
    const codeTagStart = line.match(/^\s*\{%\s*code([^%]*)%\}\s*$/);
    if (codeTagStart) {
      flushMd();
      const attrs = codeTagStart[1];
      const titleMatch = attrs.match(/title="([^"]*)"/);
      const lineNumMatch = attrs.match(/lineNumbers="([^"]*)"/);
      const title = titleMatch ? unescapeGitBookText(titleMatch[1]).trim() : '';
      const lineNumbers = lineNumMatch ? lineNumMatch[1] === 'true' : false;
      i++;
      const inner = [];
      while (i < lines.length && !/^\s*\{%\s*endcode\s*%\}\s*$/.test(lines[i])) {
        inner.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const innerStr = inner.join('\n').trim();
      const fenceMatch = innerStr.match(/^```([^\n]*)\n([\s\S]*?)```\s*$/);
      if (fenceMatch) {
        const rawLang = fenceMatch[1].trim();
        const code = fenceMatch[2].replace(/\n$/, '');
        const lang = detectCodeLanguage(code, rawLang, title);
        const codeId = ctx.registerCodeBlock(title, lang, code);
        blocks.push({ type: 'code', id: codeId, title, lang, code, lineNumbers, highlightLines: [] });
      } else {
        // Fallback if <pre> or plain text inside {% code %}
        const sub = await parseBlocks(innerStr, ctx);
        blocks.push(...sub);
      }
      continue;
    }

    // 4. Standard fenced code block ```lang ... ```
    const fenceStart = line.match(/^```([^\n]*)$/);
    if (fenceStart) {
      flushMd();
      const rawLang = fenceStart[1].trim();
      i++;
      const codeLines = [];
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const code = codeLines.join('\n');
      // Infer filename from immediately preceding heading/paragraph like "Create `ions.mdp`:" or "Input file: `scf.silicon.in`"
      let inferredTitle = '';
      const prev = blocks[blocks.length - 1];
      if (prev && (prev.type === 'markdown' || prev.type === 'heading')) {
        const prevText = prev.type === 'heading' ? prev.raw : prev.content.trim().split('\n').pop() || '';
        const fnMatch = prevText.match(/(?:create|input\s*file|file|script|save\s+as)[:\s]+`([A-Za-z0-9._-]+\.(?:in|inp|mdp|pwtk|py|sh|f90|dat|top|gro|yaml|yml|txt))`\s*:?$/i);
        if (fnMatch) inferredTitle = fnMatch[1];
      }
      const lang = detectCodeLanguage(code, rawLang, inferredTitle);
      const codeId = ctx.registerCodeBlock(inferredTitle, lang, code);
      blocks.push({ type: 'code', id: codeId, title: inferredTitle, lang, code, lineNumbers: false, highlightLines: [] });
      continue;
    }

    // 5. HTML <pre ...><code>...</code></pre>
    if (/^\s*<pre\b/i.test(line)) {
      flushMd();
      const preLines = [line];
      while (i < lines.length && !/<\/pre>/i.test(lines[i])) {
        i++;
        if (i < lines.length) preLines.push(lines[i]);
      }
      i++;
      const rawPre = preLines.join('\n');
      const titleMatch = rawPre.match(/data-title="([^"]*)"/i);
      const hasLineNumbers = /data-line-numbers/i.test(rawPre);
      let title = titleMatch ? unescapeGitBookText(decodeHtmlEntities(titleMatch[1])).trim() : '';
      const codeInnerMatch = rawPre.match(/<code[^>]*>([\s\S]*?)<\/code>/i);
      let codeHtml = codeInnerMatch ? codeInnerMatch[1] : rawPre.replace(/<\/?pre[^>]*>/gi, '');

      // Check if first line is an <a data-footnote-ref ...>filename</a>
      const fnTitleMatch = codeHtml.match(/^<a[^>]*data-footnote-ref[^>]*>([^<]+)<\/a>\s*\n+/i);
      if (fnTitleMatch) {
        if (!title) title = decodeHtmlEntities(fnTitleMatch[1]).trim();
        codeHtml = codeHtml.slice(fnTitleMatch[0].length);
      }

      // Extract <strong> highlighted lines before stripping tags
      const highlightLines = [];
      const rawCodeLines = codeHtml.split('\n');
      let inStrong = false;
      const cleanedCodeLines = rawCodeLines.map((cl, idx) => {
        const startsStrong = /<strong\b[^>]*>/i.test(cl);
        const endsStrong = /<\/strong>/i.test(cl);
        const lineHasStrong = inStrong || startsStrong;
        if (startsStrong && !endsStrong) inStrong = true;
        if (endsStrong) inStrong = false;
        const stripped = decodeHtmlEntities(cl.replace(/<[^>]+>/g, ''));
        if (lineHasStrong && stripped.trim().length > 0) {
          highlightLines.push(idx + 1);
        }
        return stripped;
      });
      // Remove trailing empty line if present
      while (cleanedCodeLines.length > 0 && cleanedCodeLines[cleanedCodeLines.length - 1] === '') {
        cleanedCodeLines.pop();
      }
      const code = cleanedCodeLines.join('\n');
      const lang = detectCodeLanguage(code, '', title);
      const codeId = ctx.registerCodeBlock(title, lang, code);
      blocks.push({
        type: 'code',
        id: codeId,
        title,
        lang,
        code,
        lineNumbers: hasLineNumbers,
        highlightLines
      });
      continue;
    }

    // 6. <details> ... <summary>...</summary> ... </details>
    if (/^\s*<details\b/i.test(line)) {
      flushMd();
      i++;
      const detLines = [];
      while (i < lines.length && !/^\s*<\/details>\s*$/i.test(lines[i])) {
        detLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const detStr = detLines.join('\n').trim();
      const sumMatch = detStr.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
      const summary = sumMatch ? decodeHtmlEntities(sumMatch[1]).trim() : 'Details';
      const bodyStr = sumMatch ? detStr.replace(sumMatch[0], '').trim() : detStr;
      const innerBlocks = await parseBlocks(bodyStr, ctx);
      blocks.push({ type: 'details', summary, blocks: innerBlocks });
      continue;
    }

    // 7. Display math $$ ... $$
    if (/^\s*\$\$\s*$/.test(line)) {
      flushMd();
      i++;
      const mathLines = [];
      while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i])) {
        mathLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const formula = mathLines.join('\n').replace(/\\\*/g, '*').trim();
      blocks.push({ type: 'math', formula });
      continue;
    }

    // 8. HTML <div ...><figure>... or <figure>...
    if (/^\s*(?:<div[^>]*>)?\s*<figure\b/i.test(line)) {
      flushMd();
      const figLines = [line];
      while (i < lines.length && !/<\/figure>/i.test(lines[i])) {
        i++;
        if (i < lines.length) figLines.push(lines[i]);
      }
      i++;
      const rawFig = figLines.join('\n');
      const srcMatch = rawFig.match(/src="([^"]+)"/i);
      const altMatch = rawFig.match(/alt="([^"]*)"/i);
      const capMatch = rawFig.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
      const widthMatch = rawFig.match(/width="([^"]+)"/i);
      if (srcMatch) {
        const localSrc = await cacheImage(srcMatch[1]);
        blocks.push({
          type: 'figure',
          src: localSrc,
          alt: altMatch ? decodeHtmlEntities(altMatch[1]) : 'Diagram',
          caption: capMatch ? decodeHtmlEntities(capMatch[1].replace(/<[^>]+>/g, '')).trim() : '',
          width: widthMatch ? Number(widthMatch[1]) || undefined : undefined
        });
      }
      continue;
    }

    mdBuf.push(line);
    i++;
  }

  flushMd();
  return blocks;
}

function splitRichMarkdown(chunk, blocks, ctx) {
  const lines = chunk.split('\n');
  let buf = [];

  function flushBuf() {
    const s = buf.join('\n').trim();
    buf = [];
    if (!s) return;
    // Normalize inline math like $\\Gamma$ -> $\Gamma$ and clean empty footnote markers
    let normalized = s
      .replace(/\$\\\\([A-Za-z]+)\$/g, (_, cmd) => `$\\${cmd}$`)
      .replace(/\[([^\]]+)\]\(#user-content-fn-(\d+)\)\[\^\2\]/g, (_, label, fnId) => {
        const fnDef = ctx.footnotes[fnId];
        if (fnDef) {
          return `${label}[^${fnId}]`;
        }
        return `<span class="inline-note-pill">${label}</span>`;
      });
    blocks.push({ type: 'markdown', content: normalized });
  }

  let idx = 0;
  while (idx < lines.length) {
    const line = lines[idx];
    // Heading (# .. ####)
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      flushBuf();
      const level = hMatch[1].length;
      const rawText = hMatch[2].trim();
      const cleanText = unescapeGitBookText(rawText.replace(/<[^>]+>/g, '').replace(/`([^`]+)`/g, '$1')).trim();
      if (level === 1 && !ctx.seenH1) {
        ctx.seenH1 = true;
        // Skip duplicate H1 because page header renders the H1
      } else {
        const id = ctx.uniqueId(slugify(cleanText));
        if (level >= 2 && level <= 4) {
          ctx.toc.push({ id, text: cleanText, level });
        }
        blocks.push({ type: 'heading', level, id, text: cleanText, raw: rawText });
      }
      idx++;
      continue;
    }

    // Markdown table
    if (
      /^\|.+\|\s*$/.test(line) &&
      idx + 1 < lines.length &&
      /^\|[\s:|-]+\|\s*$/.test(lines[idx + 1])
    ) {
      flushBuf();
      const headers = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      idx += 2; // skip header and separator
      const rows = [];
      while (idx < lines.length && /^\|.+\|\s*$/.test(lines[idx])) {
        rows.push(lines[idx].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
        idx++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    buf.push(line);
    idx++;
  }
  flushBuf();
}

function collectPlainText(blocks) {
  const parts = [];
  for (const b of blocks) {
    if (b.type === 'heading') parts.push(b.text);
    else if (b.type === 'markdown') parts.push(b.content.replace(/[#*_`[\]()]/g, ' '));
    else if (b.type === 'code') parts.push((b.title ? b.title + ' ' : '') + b.code);
    else if (b.type === 'hint') parts.push(collectPlainText(b.blocks));
    else if (b.type === 'details') parts.push(b.summary + ' ' + collectPlainText(b.blocks));
    else if (b.type === 'stepper') {
      for (const s of b.steps) {
        parts.push(s.title + ' ' + collectPlainText(s.blocks));
      }
    } else if (b.type === 'table') {
      parts.push(b.headers.join(' ') + ' ' + b.rows.map(r => r.join(' ')).join(' '));
    }
  }
  return parts.join('\n').replace(/\s+/g, ' ').trim();
}

function buildNavTree(flatPages) {
  const root = [];
  const stack = [{ indent: -1, children: root }];
  for (const p of flatPages) {
    const node = {
      id: p.id,
      slug: p.slug,
      title: p.title,
      description: p.description,
      children: []
    };
    while (stack.length > 1 && stack[stack.length - 1].indent >= p.indent) {
      stack.pop();
    }
    stack[stack.length - 1].children.push(node);
    stack.push({ indent: p.indent, children: node.children });
  }
  return root;
}

function computeBreadcrumbs(tree, targetId, trail = []) {
  for (const node of tree) {
    const next = [...trail, { id: node.id, title: node.title }];
    if (node.id === targetId) return next;
    const found = computeBreadcrumbs(node.children, targetId, next);
    if (found) return found;
  }
  return null;
}

async function run() {
  const { sections, rawByUrl } = await loadSectionsAndPages();
  const notebookMeta = {
    QuantumESPRESSO: {
      id: 'quantum-espresso',
      title: 'QuantumESPRESSO',
      displayTitle: 'Quantum ESPRESSO',
      subtitle: 'DFT, PWscf, PWTK, Phonons, Yambo, EPW & Post-Processing',
      badge: 'DFT / Ab Initio',
      icon: 'atom'
    },
    GROMACS: {
      id: 'gromacs',
      title: 'GROMACS',
      displayTitle: 'GROMACS',
      subtitle: 'Molecular Dynamics Workflows, ACPYPE Topology & Analysis',
      badge: 'MD Simulations',
      icon: 'molecules'
    }
  };

  const notebooks = [];
  const pagesMap = {};

  for (const sec of sections) {
    const meta = notebookMeta[sec.name] || {
      id: slugify(sec.name),
      title: sec.name,
      displayTitle: sec.name,
      subtitle: 'Documentation Notebook',
      badge: 'Docs',
      icon: 'book'
    };

    const secManifestPages = sec.pages
      .map((p) => {
        const rel = p.url.replace('https://laser-5.gitbook.io/laser-docs/', '');
        const slug = rel.replace(/\.md$/, '');
        const id = `${meta.id}/${slug.replace(/^gromacs\//, '')}`;
        return {
          ...p,
          rel,
          slug,
          id,
          title: unescapeGitBookText(p.title)
        };
      })
      .filter((p) => !(meta.id === 'gromacs' && (p.id === 'gromacs/hands-on' || p.id.startsWith('gromacs/hands-on/'))));

    let tree = buildNavTree(secManifestPages);
    if (meta.id === 'quantum-espresso') {
      const moveIds = [
        'quantum-espresso/lattice-const_bulk-modulus',
        'quantum-espresso/vib-mol-spectra'
      ];
      const movedNodes = [];
      tree = tree.filter((node) => {
        if (moveIds.includes(node.id)) {
          movedNodes.push(node);
          return false;
        }
        return true;
      });
      const pwtkNode = tree.find((n) => n.id === 'quantum-espresso/pwtk-workflows');
      if (pwtkNode) {
        for (const id of moveIds) {
          const found = movedNodes.find((n) => n.id === id);
          if (found) pwtkNode.children.push(found);
        }
      }
    }

    const flatOrder = [];
    const flattenTree = (nodes) => {
      for (const n of nodes) {
        flatOrder.push(n.id);
        if (n.children.length > 0) flattenTree(n.children);
      }
    };
    flattenTree(tree);

    notebooks.push({
      ...meta,
      defaultPageId: flatOrder[0],
      pageCount: flatOrder.length,
      tree,
      flatOrder
    });

    for (const p of secManifestPages) {
      const rawMd = rawByUrl.get(p.url) || '';
      const cleaned = cleanPageMarkdown(rawMd);
      const { md: bodyMd, footnotes } = extractFootnotes(cleaned);

      const usedIds = new Map();
      const codeFiles = [];
      const ctx = {
        seenH1: false,
        toc: [],
        footnotes,
        uniqueId(base) {
          const count = usedIds.get(base) || 0;
          usedIds.set(base, count + 1);
          return count === 0 ? base : `${base}-${count + 1}`;
        },
        registerCodeBlock(title, lang, code) {
          const id = ctx.uniqueId(title ? `code-${slugify(title)}` : `code-${codeFiles.length + 1}`);
          codeFiles.push({
            id,
            title: title || `${lang.toUpperCase()} snippet #${codeFiles.length + 1}`,
            hasExplicitTitle: Boolean(title),
            lang,
            lineCount: code.split('\n').length
          });
          return id;
        }
      };

      const blocks = await parseBlocks(bodyMd, ctx);

      // Attach non-empty footnotes if any
      const nonEmptyFootnotes = Object.entries(footnotes)
        .filter(([, v]) => v.trim().length > 0)
        .map(([id, text]) => ({ id, text }));

      const searchText = collectPlainText(blocks);
      const wordCount = searchText.split(/\s+/).filter(Boolean).length;
      const readingTimeMin = Math.max(1, Math.ceil(wordCount / 190));

      const breadcrumbs = computeBreadcrumbs(tree, p.id) || [{ id: p.id, title: p.title }];

      pagesMap[p.id] = {
        id: p.id,
        notebookId: meta.id,
        notebookTitle: meta.title,
        slug: p.slug,
        title: p.title,
        description: p.description || '',
        breadcrumbs,
        blocks,
        footnotes: nonEmptyFootnotes,
        toc: ctx.toc,
        codeFiles,
        wordCount,
        readingTimeMin,
        codeBlockCount: codeFiles.length,
        searchText,
        rawMarkdown: cleaned
      };
    }
  }

  const output = {
    site: {
      title: 'LASER Docs',
      tagline: 'Computational Materials Science & Molecular Dynamics Tutorial Notebooks'
    },
    notebooks,
    pages: pagesMap
  };

  const outFile = path.join(outDataDir, 'docs.json');
  fs.writeFileSync(outFile, JSON.stringify(output, null, 2));
  const stats = fs.statSync(outFile);
  console.log(`Generated ${outFile} (${(stats.size / 1024).toFixed(1)} KB)`);
  console.log(`Notebooks: ${notebooks.map(n => `${n.title} (${n.pageCount} pages)`).join(', ')}`);
  const totalCode = Object.values(pagesMap).reduce((a, p) => a + p.codeBlockCount, 0);
  const langCounts = {};
  for (const p of Object.values(pagesMap)) {
    for (const cf of p.codeFiles) {
      langCounts[cf.lang] = (langCounts[cf.lang] || 0) + 1;
    }
  }
  console.log(`Total parsed code blocks: ${totalCode}`, langCounts);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
