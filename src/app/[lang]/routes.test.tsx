import "@/test-utils/route-modules";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import test, { type TestContext } from "node:test";
import type { Metadata } from "next";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { prerender } from "react-dom/static";
import ContactForm from "@/components/contact/ContactForm";
import en from "@/dictionaries/en.json";
import ko from "@/dictionaries/ko.json";
import { i18n } from "@/i18n-config";
import { INDEXABLE_ROBOTS } from "@/lib/metadata/shared";
import { getAllPosts, getBlogPageCount } from "@/lib/posts";
import { getAllProjects } from "@/lib/projects";
import { getSiteBaseUrl } from "@/lib/site-config";
import * as blog from "./blog/page";
import * as post from "./blog/[slug]/page";
import * as archive from "./blog/page/[page]/page";
import * as search from "./blog/search/page";
import ContactPage, * as contact from "./contact/page";
import LocaleLayout from "./layout";
import * as home from "./page";
import ProfileLayout from "./profile/layout";
import * as profile from "./profile/page";
import ProjectsLayout from "./projects/layout";
import * as projects from "./projects/page";
import * as project from "./projects/[slug]/page";

// Metadata follows the deployment's noindex policy, and Vercel runs this suite
// on preview builds too.
process.env.VERCEL_ENV = "production";

const baseUrl = getSiteBaseUrl();
const params = <T,>(value: T): Promise<T> => Promise.resolve(value);

const render = async (page: Promise<ReactNode>): Promise<string> =>
  new Response((await prerender(await page)).prelude).text();

/** Next's `digest` for a thrown redirect or notFound, e.g. "307 /ko/blog". */
const outcome = async (page: Promise<unknown>): Promise<string> => {
  try {
    await page;
    return "200";
  } catch (error) {
    const digest = String((error as { digest?: unknown }).digest);
    const [kind, , url, status] = digest.split(";");
    if (kind === "NEXT_REDIRECT") return `${status} ${url}`;
    if (digest === "NEXT_HTTP_ERROR_FALLBACK;404") return "404";
    throw error;
  }
};

const visitPost = (lang: string, slug: string) =>
  post.default({ params: params({ lang, slug }) });
const visitArchive = (lang: string, page: string) =>
  archive.default({ params: params({ lang, page }) });
const visitProject = (lang: string, slug: string) =>
  project.default({ params: params({ lang, slug }) });
const visitSearch = (lang: string, q?: string | string[]) =>
  search.default({ params: params({ lang }), searchParams: params({ q }) });

const hreflangs = (metadata: Metadata): string[] =>
  Object.keys(metadata.alternates?.languages ?? {}).filter((key) => key !== "x-default");

/** The prev/next links of a detail page as `label: href`. */
const prevNext = (html: string): string[] =>
  [...(html.match(/<nav class="mt-16.*?<\/nav>/)?.[0] ?? "").matchAll(/<a\b[^>]*>/g)].map(
    ([link]) =>
      `${link.match(/aria-label="([^:"]*):/)?.[1]}: ${link.match(/href="([^"]*)"/)?.[1]}`
  );

/** Hides content files, so a test does not depend on what is translated today. */
const withoutFiles = (t: TestContext, isHidden: (fileName: string) => boolean) => {
  const readdir = fs.readdir;
  t.mock.method(fs, "readdir", async (directory: string) =>
    (await readdir(directory)).filter((fileName) => !isHidden(fileName))
  );
};

/** A post published in both locales. */
const pairedSlug = async (): Promise<string> => {
  const enSlugs = new Set((await getAllPosts("en")).map(({ slug }) => slug));
  const paired = (await getAllPosts("ko")).find(({ slug }) => enSlugs.has(slug));
  assert.ok(paired);
  return paired.slug;
};

test("a post missing in one locale redirects temporarily to the published one", async (t) => {
  const slug = await pairedSlug();
  assert.equal(await outcome(visitPost("en", slug)), "200");

  withoutFiles(t, (fileName) => fileName === `${slug}.en.mdx`);
  assert.equal(await outcome(visitPost("en", slug)), `307 /ko/blog/${slug}`);
  assert.equal(await outcome(visitPost("ko", slug)), "200");
});

test("unknown posts, projects and locales are 404s", async () => {
  const [{ slug }] = await getAllPosts("ko");

  assert.equal(await outcome(visitPost("ko", "no-such-post")), "404");
  assert.equal(await outcome(visitProject("en", "no-such-project")), "404");
  for (const lang of ["fr", "KO", "sitemap.xml", ""]) {
    assert.equal(await outcome(visitPost(lang, slug)), "404");
    assert.equal(await outcome(visitArchive(lang, "2")), "404");
    assert.equal(await outcome(visitProject(lang, "mamma")), "404");
    assert.equal(await outcome(visitSearch(lang, "ai")), "404");
    for (const page of [home, blog, projects, profile, contact]) {
      assert.equal(await outcome(page.default({ params: params({ lang }) })), "404");
    }
  }
});

test("archive pages exist from 2 to the last page; page 1 is /blog", async () => {
  for (const lang of i18n.locales) {
    const last = getBlogPageCount((await getAllPosts(lang)).length);

    assert.equal(await outcome(visitArchive(lang, "1")), `308 /${lang}/blog`);
    assert.equal(await outcome(visitArchive(lang, "2")), "200");
    assert.equal(await outcome(visitArchive(lang, String(last))), "200");
    for (const page of ["0", "02", "2.0", "-1", "abc", "2x", String(last + 1), "1e1"]) {
      assert.equal(await outcome(visitArchive(lang, page)), "404", page);
    }
    assert.deepEqual(
      await archive.generateStaticParams({ params: { lang } }),
      Array.from({ length: last - 1 }, (_, index) => ({ page: String(index + 2) }))
    );
  }
});

test("search lists matches for the query and sends an empty one back to /blog", async () => {
  assert.equal(await outcome(visitSearch("en")), "307 /en/blog");
  assert.equal(await outcome(visitSearch("en", "   ")), "307 /en/blog");

  const html = await render(visitSearch("en", "zz-no-such-topic"));
  assert.match(html, /value="zz-no-such-topic"/);
  assert.match(html, />0 results</);
});

test("prev and next follow the listing order of posts and projects", async () => {
  for (const [lang, labels] of [["ko", ko.blog], ["en", en.blog]] as const) {
    const posts = await getAllPosts(lang); // newest first
    const at = async (index: number) => prevNext(await render(visitPost(lang, posts[index].slug)));
    const older = (index: number) => `${labels.previous}: /${lang}/blog/${posts[index].slug}`;
    const newer = (index: number) => `${labels.next}: /${lang}/blog/${posts[index].slug}`;

    assert.deepEqual(await at(1), [older(2), newer(0)]);
    assert.deepEqual(await at(0), [older(1)]);
    assert.deepEqual(await at(posts.length - 1), [newer(posts.length - 2)]);
  }

  const items = await getAllProjects("en");
  assert.deepEqual(prevNext(await render(visitProject("en", items[1].slug))), [
    `${en.projects.previous}: /en/projects/${items[0].slug}`,
    `${en.projects.next}: /en/projects/${items[2].slug}`,
  ]);
});

test("hreflang names exactly the locales a page exists in", async (t) => {
  const slug = await pairedSlug();
  const locales = async () => ({
    post: hreflangs(await post.generateMetadata({ params: params({ lang: "ko", slug }) })),
    archive: hreflangs(await archive.generateMetadata({ params: params({ lang: "ko", page: "2" }) })),
    missingArchive: hreflangs(
      await archive.generateMetadata({ params: params({ lang: "en", page: "2" }) })
    ),
  });
  assert.deepEqual(await locales(), {
    post: ["ko", "en"],
    archive: ["ko", "en"],
    missingArchive: ["ko", "en"],
  });

  withoutFiles(t, (fileName) => fileName.endsWith(".en.mdx"));
  assert.deepEqual(await locales(), { post: ["ko"], archive: ["ko"], missingArchive: [] });
});

test("indexable pages say so and advertise their canonical URL and feed", async () => {
  const slug = await pairedSlug();

  for (const lang of i18n.locales) {
    const pages: [string, Promise<Metadata>, boolean][] = [
      ["", home.generateMetadata({ params: params({ lang }) }), false],
      ["/profile", profile.generateMetadata({ params: params({ lang }) }), false],
      ["/projects", projects.generateMetadata({ params: params({ lang }) }), false],
      ["/contact", contact.generateMetadata({ params: params({ lang }) }), false],
      ["/projects/mamma", project.generateMetadata({ params: params({ lang, slug: "mamma" }) }), false],
      ["/blog", blog.generateMetadata({ params: params({ lang }) }), true],
      ["/blog/page/2", archive.generateMetadata({ params: params({ lang, page: "2" }) }), true],
      [`/blog/${slug}`, post.generateMetadata({ params: params({ lang, slug }) }), true],
    ];

    for (const [path, pending, hasFeed] of pages) {
      const metadata = await pending;
      assert.deepEqual(metadata.robots, INDEXABLE_ROBOTS, path);
      assert.equal(metadata.alternates?.canonical, `${baseUrl}/${lang}${path}`);
      assert.equal(metadata.openGraph?.url, `${baseUrl}/${lang}${path}`);
      assert.deepEqual(
        metadata.alternates?.types,
        hasFeed ? { "application/rss+xml": `${baseUrl}/${lang}/feed.xml` } : undefined,
        path
      );
    }

    assert.deepEqual(
      (await search.generateMetadata({ params: params({ lang }) })).robots,
      { index: false, follow: true }
    );
  }
});

test("a hidden post stays reachable but is noindex and gets no static page", async (t) => {
  const [{ slug }] = await getAllPosts("ko");
  const readFile = fs.readFile;
  // No published post is hidden, so mark one hidden as it is read.
  t.mock.method(fs, "readFile", async (...args: Parameters<typeof readFile>) => {
    const source = await readFile(...args);
    return String(args[0]).endsWith(`${slug}.ko.mdx`)
      ? String(source).replace("export const metadata = {", "export const metadata = {\n  hidden: true,")
      : source;
  });

  const metadata = await post.generateMetadata({ params: params({ lang: "ko", slug }) });
  assert.deepEqual(metadata.robots, { index: false, follow: false });
  assert.equal(await outcome(visitPost("ko", slug)), "200");
  assert.ok(
    !(await post.generateStaticParams({ params: { lang: "ko" } })).some((item) => item.slug === slug)
  );
});

test("each locale prerenders its own posts and projects", async () => {
  for (const lang of i18n.locales) {
    assert.deepEqual(
      await post.generateStaticParams({ params: { lang } }),
      (await getAllPosts(lang)).map(({ slug }) => ({ slug }))
    );
    assert.deepEqual(
      await project.generateStaticParams({ params: { lang } }),
      (await getAllProjects(lang)).map(({ slug }) => ({ slug }))
    );
  }
});

test("the document declares the language of its locale", async () => {
  for (const lang of i18n.locales) {
    const document = await LocaleLayout({ children: null, params: params({ lang }) });

    assert.equal(document.type, "html");
    assert.equal(document.props.lang, lang);
  }
  assert.equal(await outcome(LocaleLayout({ children: null, params: params({ lang: "fr" }) })), "404");
});

test("every home section is inside the one main landmark of the initial HTML", async () => {
  // A Suspense boundary here once left the project and blog sections in hidden
  // containers after the footer until a script moved them.
  const html = await render(home.default({ params: params({ lang: "en" }) }));
  const main = html.match(/<main\b[\s\S]*<\/main>/)?.[0] ?? "";

  assert.equal(html.match(/<main\b/g)?.length, 1);
  assert.match(main, /href="\/en\/projects\/mamma"/);
  assert.match(main, /href="\/en\/blog\/[a-z0-9-]+"/);
  assert.doesNotMatch(html, /<template|hidden id="S:/);
});

test("profile, project and contact pages each have exactly one main landmark", async () => {
  const at = { params: params({ lang: "en" }) };
  const pages = {
    profile: <ProfileLayout>{await profile.default(at)}</ProfileLayout>,
    projects: <ProjectsLayout>{await projects.default(at)}</ProjectsLayout>,
    project: <ProjectsLayout>{await visitProject("en", "mamma")}</ProjectsLayout>,
    contact: await ContactPage(at),
  };

  for (const [name, page] of Object.entries(pages)) {
    const html = await render(params(page));
    assert.equal(html.match(/<main\b/g)?.length, 1, name);
    assert.match(html, /<main id="main-content" tabindex="-1"/i, name);
  }
});

test("the contact form is sent only the strings it renders", async () => {
  const findForm = (node: ReactNode): ReactElement<{ dict: object }> | undefined => {
    for (const child of Children.toArray(node)) {
      if (!isValidElement<{ children?: ReactNode; dict: object }>(child)) continue;
      const found = child.type === ContactForm ? child : findForm(child.props.children);
      if (found) return found;
    }
  };
  const form = findForm(await ContactPage({ params: params({ lang: "en" }) }));
  assert.ok(form);

  const source = await fs.readFile("src/components/contact/ContactForm.tsx", "utf8");
  for (const key of Object.keys(form.props.dict)) {
    assert.match(source, new RegExp(`dict\\.${key}\\b`), `${key} is serialized but never read`);
  }
});
