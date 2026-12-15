export interface NavNode {
  id: string;
  slug: string;
  title: string;
  description: string;
  children: NavNode[];
}

export interface Notebook {
  id: string;
  title: string;
  displayTitle: string;
  subtitle: string;
  badge: string;
  icon: string;
  defaultPageId: string;
  pageCount: number;
  tree: NavNode[];
  flatOrder: string[];
}

export interface HeadingBlock {
  type: 'heading';
  level: number;
  id: string;
  text: string;
  raw: string;
}

export interface MarkdownBlock {
  type: 'markdown';
  content: string;
}

export interface CodeBlockData {
  type: 'code';
  id: string;
  title: string;
  lang: string;
  code: string;
  lineNumbers: boolean;
  highlightLines: number[];
}

export interface StepItem {
  id: string;
  title: string;
  blocks: DocBlock[];
}

export interface StepperBlock {
  type: 'stepper';
  steps: StepItem[];
}

export interface HintBlock {
  type: 'hint';
  style: string;
  blocks: DocBlock[];
}

export interface DetailsBlock {
  type: 'details';
  summary: string;
  blocks: DocBlock[];
}

export interface MathBlock {
  type: 'math';
  formula: string;
}

export interface FigureBlock {
  type: 'figure';
  src: string;
  alt: string;
  caption: string;
  width?: number;
}

export interface TableBlock {
  type: 'table';
  headers: string[];
  rows: string[][];
}

export type DocBlock =
  | HeadingBlock
  | MarkdownBlock
  | CodeBlockData
  | StepperBlock
  | HintBlock
  | DetailsBlock
  | MathBlock
  | FigureBlock
  | TableBlock;

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export interface CodeFileRef {
  id: string;
  title: string;
  hasExplicitTitle: boolean;
  lang: string;
  lineCount: number;
}

export interface BreadcrumbItem {
  id: string;
  title: string;
}

export interface FootnoteItem {
  id: string;
  text: string;
}

export interface PageData {
  id: string;
  notebookId: string;
  notebookTitle: string;
  slug: string;
  title: string;
  description: string;
  sourceUrl: string;
  breadcrumbs: BreadcrumbItem[];
  blocks: DocBlock[];
  footnotes: FootnoteItem[];
  toc: TocItem[];
  codeFiles: CodeFileRef[];
  wordCount: number;
  readingTimeMin: number;
  codeBlockCount: number;
  searchText: string;
  rawMarkdown: string;
}

export interface DocsDatabase {
  site: {
    title: string;
    tagline: string;
    sourceUrl: string;
  };
  notebooks: Notebook[];
  pages: Record<string, PageData>;
}
