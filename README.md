# LASER Docs — Computational Physics & MD Tutorial Notebooks

An interactive, GitBook-style documentation platform for **Quantum ESPRESSO** (DFT, PWscf, PWTK, Phonons, Yambo, EPW, Thermo_PW, BoltzTraP2) and **GROMACS** (Molecular Dynamics, ACPYPE topology, workflows & analysis), sourced from [LASER Docs](https://laser-5.gitbook.io/laser-docs).

**Live Site:** https://sebind.github.io/abinitio/

## Features

- **Top Notebook Switcher Dropdown**: Instantly switch between **QuantumESPRESSO** (43 pages) and **GROMACS** (23 pages) with remembered per-notebook page state.
- **Rich Code Formatting & Interactive Code Blocks**:
  - Custom syntax highlighting for **Quantum ESPRESSO** (`.in` namelists & cards) and **GROMACS** (`.mdp`), plus **Bash**, **Tcl/PWTK**, **Python**, **Fortran**, and **YAML**.
  - One-click **Copy**, **Download** as ready-to-run input files, **in-place Edit/Customize** before copying or downloading, **Line Numbers**, **Word Wrap**, **Highlighted Lines**, and **Collapse/Expand**.
- **Interactive Lab Workflows**:
  - Numbered workflow steppers with persistent step check-offs.
  - Per-page completion tracking, bookmarks, reading progress indicator, and copy-as-Markdown.
  - Sticky **On This Page** Table of Contents and **Input Files** quick-jump rail.
- **Instant Full-Text Search (`Ctrl K` / `/`)**: Searches titles, headings, filenames, commands, and input parameters across both notebooks.
- **KaTeX Math, Callout Hints, Accordions, Responsive Tables & Lightbox Figures**.
- **Adaptive Light & Dark Theme** synced with OS preferences and persistent override.

## Development

```bash
npm install
npm run dev
```

## Production Build & Preview

```bash
npm run build
npm run preview
```

## Re-Syncing Documentation from GitBook

```bash
npm run sync-docs
```

## Deployment

Pushing to `main` automatically builds and deploys to GitHub Pages via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
