# CLAUDE.md

This file provides guidance for AI assistants working with the **hyunjoong.kim** codebase — a personal portfolio and tech blog built with Next.js.

## Project Overview

A bilingual (Korean/English) personal portfolio site and tech blog for Hyunjoong Kim. Content is authored in MDX, deployed on Vercel, and uses route-based i18n with Korean as the default locale.

- **Live site:** https://hyunjoong.kim
- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4 (dark theme only)
- **Content:** MDX files with inline metadata exports
- **Deployment:** Vercel (automatic from git)

## Commands

```bash
npm run dev      # Start development server (localhost:3000)
npm run build    # Deterministic quality gate, then Next production build
npm run start    # Start production server
npm run lint     # ESLint with next/core-web-vitals + next/typescript
npm run typecheck # TypeScript without emitting files
npm test         # Run all TypeScript unit and policy tests
npm run content:validate:strict      # Validate all MDX metadata/content contracts
npm run content:validate:automation  # Enforce bilingual automation policy
npm run content:validate:assets      # Reject missing local images/assets referenced by MDX
npm run content:verify               # Run every deterministic content gate
npm run check    # Tests + content gates + lint + typecheck
npm run verify   # Vercel-safe build gate + production dependency audit
```

Tests use Node's built-in test runner through `tsx`. A test can call a route's page and `generateMetadata` directly when it imports `@/test-utils/route-modules` first (see `src/app/[lang]/routes.test.tsx`); prefer that over matching source text. GitHub Actions runs `npm run verify` for pull requests, production-branch pushes, and the weekly scheduled health check.

## Project Structure

```
src/
├── app/                        # Next.js App Router
│   ├── [lang]/                 # Dynamic i18n routing (ko, en)
│   │   ├── layout.tsx          # Root layout with metadata, nav
│   │   ├── page.tsx            # Home page
│   │   ├── blog/               # Blog listing, pagination, search + [slug] detail pages
│   │   ├── projects/           # Project listing + [slug] detail pages
│   │   ├── profile/            # Profile/about page
│   │   ├── contact/            # Contact form page
│   │   └── feed.xml/           # Per-locale RSS feed (prerendered)
│   ├── api/contact/            # Contact form endpoint
│   ├── llms.txt/, llms-full.txt/ # Static AI-discovery indexes
│   ├── fonts.ts                # Shared next/font declarations (both root documents import it)
│   ├── globals.css             # Global styles, animations, highlight.js theme
│   ├── robots.ts               # robots.txt generation
│   └── sitemap.ts              # XML sitemap generation
├── components/
│   ├── layout/                 # Navigation, Footer, LanguageSwitcher, PageShell, Breadcrumbs, PrevNextNav, SocialLinks
│   ├── sections/               # HeroSection, AboutSection, BlogSection, ProjectsSection
│   ├── blog/                   # BlogListing, BlogToc, post category classes
│   ├── projects/               # ProjectCover (shared cover image + aspect ratio)
│   ├── contact/                # ContactForm
│   └── mdx/                    # CodeBlock, BlogImage, ImageGallery, Giscus
├── content/
│   ├── posts/                  # Blog posts as MDX ({slug}.{lang}.mdx)
│   └── projects/               # Project pages as MDX ({slug}.{lang}.mdx)
├── constants/                  # Navigation links, social links, brand info
├── dictionaries/               # i18n translations (ko.json, en.json)
├── lib/                        # posts.ts, projects.ts, content-utils.ts, metadata/, json-ld.ts, contact/
├── types/                      # TypeScript type definitions
├── i18n-config.ts              # Locale config: { defaultLocale: 'ko', locales: ['ko', 'en'] }
├── get-dictionary.ts           # Server-side dictionary loader
└── mdx-components.tsx          # Custom MDX component mappings
```

## Key Architecture Decisions

### i18n (Internationalization)

All routes are nested under `[lang]/` (e.g., `/ko/blog/...`, `/en/blog/...`). The default locale is Korean (`ko`). Supported locales are defined in `src/i18n-config.ts`. UI strings live in `src/dictionaries/ko.json` and `en.json`, loaded via `getDictionary(locale)` in server components.

### Content System

Blog posts and projects are MDX files stored in `src/content/posts/` and `src/content/projects/`. File naming convention:

```
{slug}.{lang}.mdx
```

Examples: `nextjs-architecture.ko.mdx`, `nextjs-architecture.en.mdx`

The route template owns the single visible `<h1>`. MDX `#` headings are not rendered;
start article sections at `##` so detail pages keep a correct heading hierarchy.

Metadata is defined as an inline export at the top of each MDX file (not YAML frontmatter):

```tsx
export const metadata = {
  title: "Post Title",
  excerpt: "Short description",
  category: "Engineering",    // "Engineering" | "Business" | "Insight"
  date: "2025-01-15",
  readTime: "8 min",
  lang: "ko",                 // "ko" | "en"
  keywords: ["next.js", "react"], // Required, non-empty string array
  hidden: false,              // Optional, excludes from listings
};
```

Metadata is parsed via regex in `src/lib/content-utils.ts` (shared by `posts.ts`, `projects.ts`, and the `scripts/validate-content.ts` CLI) — not via `gray-matter` frontmatter. This means the `export const metadata = { ... };` block format must be preserved exactly.

### MDX Components

Custom MDX components are mapped in `src/mdx-components.tsx`. Available custom components in MDX files:

- `<BlogImage>` — Enhanced image with caption and sizing
- `<ImageGallery>` — Multi-image grid gallery
- `<ProjectScreenshots>` — Screenshot layout for project pages
- `<CodeBlock>` — Code blocks with copy button and language badge (auto-applied to `<pre>`)

### Path Alias

TypeScript path alias `@/*` maps to `./src/*`. Always use `@/` imports.

### Fonts

Fonts are declared once in `src/app/fonts.ts`; `[lang]/layout.tsx` and `global-not-found.tsx` both import from it.

- **Inter** (variable weight) — Body text, via CSS variable `--font-inter`
- **Montserrat** (variable weight) — Headings and brand, via `--font-montserrat`
- Korean text uses the visitor's system font (`--font-korean-system`, then the browser's own fallback). A Korean webfont costs about 80 KB of render-blocking CSS on every page, so none is loaded.

### Styling Conventions

- Dark theme only (`<html class="dark">`)
- Tailwind CSS v4 with PostCSS plugin (`@tailwindcss/postcss`)
- No separate Tailwind config file — uses Tailwind v4's CSS-first configuration in `globals.css`
- Color palette: zinc-based neutrals with blue, green, purple accents
- Glassmorphism effects via `.glass-panel` class

## Development Conventions

### TypeScript

- Strict mode enabled
- Types defined in `src/types/` (blog.ts, navigation.ts, project.ts, index.ts)
- Use `type` imports where possible
- Target: ES2017, Module resolution: bundler

### ESLint

- Flat config format (`eslint.config.mjs`)
- Extends `next/core-web-vitals` and `next/typescript`
- Run `npm run lint` before committing

### Quality Gate

- Run `npm run verify` before every pull request or merge.
- `verify` must pass unit tests, strict content validation, bilingual automation policy, local asset validation, lint, production dependency audit, and the production build.
- Do not bypass a failed gate or report success from a partial command.

### Component Organization

- Layout components go in `src/components/layout/`
- Section components (home page sections) go in `src/components/sections/`
- MDX-specific components go in `src/components/mdx/`
- Import components by file path (`@/components/layout/Footer`); only `src/constants` and `src/types` have a barrel `index.ts`
- Shared page building blocks: `PageShell` (the single `<main>` landmark), `Breadcrumbs` (adds the home crumb itself), `PrevNextNav`, and `JsonLd` for structured data

### Static Generation

Pages use `generateStaticParams()` for static generation at build time. Blog and project pages are statically generated for all locale + slug combinations.

### Caching

`createContentLoader` in `src/lib/content-utils.ts` reads and parses each MDX collection once per process in production and keeps the result in module scope; outside production it falls back to React's `cache()`, so edits show up on the next render. Treat the arrays returned by `getAllPosts()` / `getAllProjects()` as read-only — they are shared across requests.

### Production Branch and Deployment

- `develop` is connected to the production Vercel deployment for `hyunjoong.kim`.
- Work on a topic branch and open a pull request into `develop`.
- Merge only after the `quality` workflow and final diff review pass.
- Verify the deployed pages, metadata, JSON-LD, sitemap, and robots response after every production merge.

## Environment Variables

Required for full functionality (set in `.env.local`):

```
NEXT_PUBLIC_BASE_URL=https://hyunjoong.kim
NEXT_PUBLIC_GISCUS_REPO=<github-username/repo>
NEXT_PUBLIC_GISCUS_REPO_ID=<repo-id>
NEXT_PUBLIC_GISCUS_CATEGORY_ID=<category-id>
RESEND_API_KEY=<resend-api-key>            # Contact form (server only)
CONTACT_TO_EMAIL=<inbox-address>
CONTACT_FROM_EMAIL=<verified-sender>
```

## Adding Content

### New Blog Post

1. Create `src/content/posts/{slug}.{lang}.mdx`
2. Add the `export const metadata = { ... }` block with all required fields
3. Write MDX content below the metadata export
4. Every new automated post from 2026-08-09 onward must include both `.ko.mdx` and `.en.mdx` files with the same slug
5. Keep the pair's date, category, and visibility identical and run `npm run verify`

### New Project

1. Create `src/content/projects/{slug}.{lang}.mdx`
2. Use the same `export const metadata` format with the project fields: `id` (`"p7"`), `title`, `adCopy`, `description`, `highlight`, `image`, `lang`, `tags`, `metrics`
3. Create both language variants for bilingual support

## External Integrations

- **Giscus** — GitHub Discussions-backed comment system (setup docs in `docs/GISCUS_SETUP.md`)
- **Vercel Speed Insights** — Performance analytics (`@vercel/speed-insights`)
- **highlight.js** — Code syntax highlighting via `rehype-highlight` with custom rainbow theme in `globals.css`

## Common Pitfalls

- MDX metadata uses `export const metadata = { ... };` format — not YAML frontmatter. The regex parser in `content-utils.ts` expects this exact format.
- All values in the metadata export must use double quotes; escape a quote inside a value as `\"`.
- The `keywords` field must be a non-empty string array. Comma-separated strings are no longer accepted.
- `hidden: true` is a boolean (not a string) in the metadata export.
- Tailwind v4 does not use a `tailwind.config.js` — configuration is CSS-first via `globals.css`.
- No Prettier is configured. Code formatting relies on ESLint rules.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
