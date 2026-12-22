import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getRouteLocale, requireLocale } from "@/lib/route-locale";
import ProfileLayout from "./profile/layout";
import ProjectsLayout from "./projects/layout";

const readRoute = (relativePath: string): string =>
  readFileSync(path.join(process.cwd(), "src/app/[lang]", relativePath), "utf8");

const SITE_ROUTES = [
  "layout.tsx",
  "page.tsx",
  "profile/page.tsx",
  "projects/page.tsx",
  "projects/[slug]/page.tsx",
  "contact/page.tsx",
] as const;

const isNotFound = (error: unknown): boolean =>
  /;404$/.test(String((error as { digest?: unknown }).digest));

test("answers an unsupported locale segment with the 404 boundary", async () => {
  assert.equal(requireLocale("ko"), "ko");
  assert.equal(await getRouteLocale(Promise.resolve({ lang: "en" })), "en");

  // `/sitemap.xml/projects` skips the proxy, so `[lang]` can be any string.
  for (const lang of ["fr", "sitemap.xml", "KO", ""]) {
    assert.throws(() => requireLocale(lang), isNotFound);
    await assert.rejects(getRouteLocale(Promise.resolve({ lang })), isNotFound);
  }
});

for (const route of SITE_ROUTES) {
  test(`${route} validates the locale segment instead of casting it`, () => {
    const source = readRoute(route);

    assert.match(source, /getRouteLocale\(params\)|requireLocale\(/);
    assert.doesNotMatch(source, /\bas\s+(?:Locale\b|\{[^}]*\blang:\s*Locale)/);
  });
}

test("keeps every home section in the initial HTML inside the main landmark", () => {
  // A Suspense boundary on this static route moved the project and blog
  // sections into hidden containers after the footer, revealed by script.
  assert.doesNotMatch(readRoute("page.tsx"), /Suspense/);
});

test("marks the home page indexable with the shared robots directives", () => {
  assert.match(readRoute("page.tsx"), /robots:\s*getIndexableRobots\(\)/);
});

test("renders one main landmark per page through the shared page shell", () => {
  for (const Layout of [ProfileLayout, ProjectsLayout]) {
    const markup = renderToStaticMarkup(<Layout>content</Layout>);

    assert.equal(markup.match(/<main\b/g)?.length, 1);
    assert.match(markup, /^<main id="main-content" tabindex="-1"/);
  }

  assert.match(readRoute("contact/page.tsx"), /<PageShell>/);
  for (const route of ["profile/page.tsx", "projects/page.tsx", "projects/[slug]/page.tsx", "contact/page.tsx"]) {
    assert.doesNotMatch(readRoute(route), /<main\b/);
  }
});

test("prerenders each project once, under its own locale", () => {
  const source = readRoute("projects/[slug]/page.tsx");

  assert.match(
    source,
    /generateStaticParams\(\{\s*params:\s*\{\s*lang\s*\},?\s*\}/
  );
  assert.match(source, /getAllProjects\(lang\)\)\.map\(\(\{ slug \}\) => \(\{ slug \}\)\)/);
});

test("sends the contact form only the dictionary strings it renders", () => {
  assert.doesNotMatch(readRoute("contact/page.tsx"), /dict=\{dict\.contact\}/);
});
