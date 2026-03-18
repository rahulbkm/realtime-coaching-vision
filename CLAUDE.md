# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server on http://localhost:3000
npm run build    # Production build
npm run start    # Run production build
npm run lint     # ESLint
```

## Stack

- **Next.js 16** with App Router (`src/app/`)
- **React 19**
- **TypeScript 5**
- **Tailwind CSS v4** (configured via `@tailwindcss/postcss` in `postcss.config.mjs`)

## Architecture

This is a standard Next.js App Router project:

- `src/app/layout.tsx` — root layout (fonts, global metadata)
- `src/app/page.tsx` — home page route
- `src/app/globals.css` — global styles and Tailwind imports

New routes go in `src/app/` as folders with a `page.tsx`. Shared components should live in `src/components/`. Server Components are the default; add `"use client"` only when needed (event handlers, hooks, browser APIs).

Tailwind v4 uses CSS-first config — no `tailwind.config.js`. Customize via CSS variables in `globals.css`.
