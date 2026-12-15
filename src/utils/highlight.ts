import Prism from 'prismjs';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-tcl';
import 'prismjs/components/prism-fortran';
import 'prismjs/components/prism-yaml';

// Custom Quantum ESPRESSO (.in / PWscf / PP / PH / Projwfc / EPW) grammar
Prism.languages.qe = {
  comment: {
    pattern: /(?:!|#).*/,
    greedy: true,
  },
  'namelist': {
    pattern: /(^|\n)\s*&[A-Za-z_][A-Za-z0-9_]*/,
    lookbehind: true,
    alias: 'keyword',
  },
  'card': {
    pattern: /(^|\n)\s*(?:ATOMIC_SPECIES|ATOMIC_POSITIONS|K_POINTS|CELL_PARAMETERS|CONSTRAINTS|OCCUPATIONS|ATOMIC_VELOCITIES|ATOMIC_FORCES|SOLVENTS|HUBBARD|ADDITIONAL_K_POINTS|BEGIN_PATH_INPUT|END_PATH_INPUT|BEGIN_ENGINE_INPUT|END_ENGINE_INPUT|BEGIN_POSITIONS|END_POSITIONS|FIRST_IMAGE|LAST_IMAGE|INTERMEDIATE_IMAGE|CLIMBING_IMAGES)\b[^\n]*/,
    lookbehind: true,
    inside: {
      keyword: /^[A-Z_]+/,
      'attr-value': /\{[^}]*\}|\([^)]*\)|\b(?:automatic|crystal|crystal_b|tpiba|tpiba_b|bohr|angstrom|alat|gamma|ortho-atomic|atomic)\b/i,
    },
  },
  string: {
    pattern: /'[^']*'|"[^"]*"/,
    greedy: true,
  },
  boolean: /\.(?:true|false)\./i,
  'property': {
    pattern: /(^|[\s,])([A-Za-z_][A-Za-z0-9_]*(?:\([^)]*\))?)(?=\s*=)/,
    lookbehind: true,
    alias: 'attr-name',
  },
  number: /\b-?(?:\d+\.?\d*|\.\d+)(?:[dDeE][+-]?\d+)?\b/,
  operator: /[=/,]/,
};

// Custom GROMACS (.mdp / .top) grammar
Prism.languages.mdp = {
  comment: {
    pattern: /;.*/,
    greedy: true,
  },
  'section': {
    pattern: /^\s*\[[^\]]+\]/m,
    alias: 'keyword',
  },
  'property': {
    pattern: /(^|\n)\s*[A-Za-z0-9_-]+(?=\s*=)/,
    lookbehind: true,
    alias: 'attr-name',
  },
  string: {
    pattern: /'[^']*'|"[^"]*"/,
    greedy: true,
  },
  boolean: /\b(?:yes|no|true|false)\b/i,
  number: /\b-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?\b/,
  operator: /=/,
};

export const LANG_LABELS: Record<string, string> = {
  qe: 'QE Input',
  mdp: 'GROMACS MDP',
  bash: 'Bash',
  tcl: 'Tcl / PWTK',
  python: 'Python',
  fortran: 'Fortran',
  yaml: 'YAML',
  text: 'Output / Text',
};

export function getLangLabel(lang: string): string {
  return LANG_LABELS[lang] || lang.toUpperCase();
}

export function getSuggestedFilename(title: string, lang: string): string {
  if (title && title.trim()) {
    return title.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  }
  switch (lang) {
    case 'qe':
      return 'input.in';
    case 'mdp':
      return 'md.mdp';
    case 'tcl':
      return 'workflow.pwtk';
    case 'python':
      return 'script.py';
    case 'fortran':
      return 'program.f90';
    case 'bash':
      return 'run.sh';
    case 'yaml':
      return 'config.yaml';
    default:
      return 'snippet.txt';
  }
}

export function highlightCode(code: string, lang: string): string {
  const grammar = Prism.languages[lang];
  if (!grammar) {
    return escapeHtml(code);
  }
  try {
    return Prism.highlight(code, grammar, lang);
  } catch {
    return escapeHtml(code);
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
