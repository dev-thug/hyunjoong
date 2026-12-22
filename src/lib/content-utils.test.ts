import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import {
  createContentLoader,
  parseContentFileName,
  parseRawStringArray,
  parseRequiredStrings,
  parseStringArray,
  readContentSource,
} from "./content-utils";

interface Entry {
  readonly slug: string;
  readonly lang: string;
  readonly order: number;
}

const createCollection = async (t: TestContext, nodeEnv: string) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "content-loader-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));

  const write = (fileName: string, source: string) =>
    fs.writeFile(path.join(directory, fileName), source);
  let reads = 0;

  const env = process.env as Record<string, string | undefined>;
  const previous = env.NODE_ENV;
  env.NODE_ENV = nodeEnv;
  t.after(() => {
    if (previous === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = previous;
  });
  const load = createContentLoader<Entry>(
    directory,
    (slug, lang) => {
      reads += 1;
      return fs.readFile(path.join(directory, `${slug}.${lang}.mdx`), "utf8");
    },
    (source, { slug, lang }) =>
      source.startsWith("order:") ? { slug, lang, order: Number(source.slice(6)) } : null,
    (a, b) => a.order - b.order
  );

  return { directory, write, load, reads: () => reads };
};

test("content file names carry a path-safe slug, a supported locale and the mdx extension", () => {
  assert.deepEqual(parseContentFileName("nextjs-architecture.ko.mdx"), { slug: "nextjs-architecture", lang: "ko" });
  assert.deepEqual(parseContentFileName("post-2.en.mdx"), { slug: "post-2", lang: "en" });
  for (const fileName of ["My_Post.ko.mdx", "post.fr.mdx", "post.ko.md", "post.draft.ko.mdx", "post.mdx", "README.md", ".ko.mdx", ""]) {
    assert.equal(parseContentFileName(fileName), null, fileName);
  }
});

test("string arrays are normalized for the site while raw entries stay inspectable", () => {
  const block = 'keywords: [" Next.js ", "", "a \\"quoted\\" term"],';
  assert.deepEqual(parseRawStringArray(block, "keywords"), [" Next.js ", "", 'a "quoted" term']);
  assert.deepEqual(parseStringArray(block, "keywords"), ["Next.js", 'a "quoted" term']);
  assert.equal(parseRawStringArray('keywords: "next.js, react",', "keywords"), undefined);
  assert.equal(parseStringArray('title: "No keywords",', "keywords"), undefined);
});

test("required strings are returned together or not at all", () => {
  const block = 'title: "Title",\n  excerpt: "  ",\n  lang: "ko",';
  assert.deepEqual(parseRequiredStrings(block, ["title", "lang"]), { title: "Title", lang: "ko" });
  assert.equal(parseRequiredStrings(block, ["title", "excerpt"]), null);
  assert.equal(parseRequiredStrings(block, ["title", "date"]), null);
});

test("single sources are read only for a validated slug and locale", async () => {
  const requested: string[] = [];
  const read = async (slug: string, lang: string) => {
    requested.push(`${slug}.${lang}`);
    if (slug === "missing") throw new Error("ENOENT");
    return "source";
  };

  assert.equal(await readContentSource(read, "post", "ko"), "source");
  assert.equal(await readContentSource(read, "missing", "en"), null);
  for (const [slug, lang] of [["../secret", "ko"], ["post", "../../en"], ["post", "fr"], ["Post", "ko"], ["", "ko"]]) {
    assert.equal(await readContentSource(read, slug, lang), null);
  }
  assert.deepEqual(requested, ["post.ko", "missing.en"]);
});

test("a collection loads every parseable content file in comparator order", async (t) => {
  const { write, load } = await createCollection(t, "test");
  await write("b.ko.mdx", "order:2");
  await write("a.en.mdx", "order:3");
  await write("c.ko.mdx", "order:1");
  await write("broken.ko.mdx", "no metadata");
  await write("My_Post.ko.mdx", "order:0");
  await write("notes.txt", "order:0");

  assert.deepEqual(await load(), [
    { slug: "c", lang: "ko", order: 1 },
    { slug: "b", lang: "ko", order: 2 },
    { slug: "a", lang: "en", order: 3 },
  ]);
});

test("a collection fails loudly instead of looking empty when content cannot be read", async (t) => {
  const { directory, write, load } = await createCollection(t, "test");
  await write("a.ko.mdx", "order:1");
  await fs.mkdir(path.join(directory, "unreadable.ko.mdx"));
  await assert.rejects(load(), (error: Error) => {
    // The error names the entry; the underlying EISDIR alone does not.
    assert.match(error.message, /unreadable\.ko\.mdx/);
    assert.match(String(error.cause), /EISDIR/);
    return true;
  });

  await fs.rm(directory, { recursive: true });
  await assert.rejects(load(), /ENOENT/);
});

test("outside production every load re-reads the directory so edits show up", async (t) => {
  const { write, load } = await createCollection(t, "development");
  await write("a.ko.mdx", "order:1");
  assert.equal((await load()).length, 1);

  await write("b.ko.mdx", "order:2");
  assert.equal((await load()).length, 2);
});

test("production loads a collection once per process and retries after a failure", async (t) => {
  const { directory, write, load, reads } = await createCollection(t, "production");
  await write("a.ko.mdx", "order:1");
  await fs.mkdir(path.join(directory, "pending.ko.mdx"));
  await assert.rejects(load(), /pending\.ko\.mdx/);

  await fs.rmdir(path.join(directory, "pending.ko.mdx"));
  const [first, second] = await Promise.all([load(), load()]);
  assert.equal(first, second);
  assert.equal(first.length, 1);
  const readsAfterFirstLoad = reads();

  await write("b.ko.mdx", "order:2");
  assert.equal(await load(), first);
  assert.equal(reads(), readsAfterFirstLoad);
});
