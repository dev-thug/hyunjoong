import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getSiteBaseUrl } from "@/lib/site-config";
import Breadcrumbs from "./Breadcrumbs";

const render = (lang: "ko" | "en") =>
  renderToStaticMarkup(
    <Breadcrumbs
      lang={lang}
      items={[
        { name: "Blog", path: `/${lang}/blog` },
        { name: "A post", path: `/${lang}/blog/a-post` },
      ]}
    />
  );

const jsonLd = (markup: string) =>
  JSON.parse(
    markup.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? ""
  );

test("prepends the localized home crumb to the visible trail", () => {
  const ko = render("ko");
  const en = render("en");

  assert.match(ko, /<a[^>]*href="\/ko"[^>]*>홈<\/a>/);
  assert.match(en, /<a[^>]*href="\/en"[^>]*>Home<\/a>/);
  assert.match(en, /<a[^>]*href="\/en\/blog"[^>]*>Blog<\/a>/);
  assert.match(en, /<span aria-current="page"[^>]*>A post<\/span>/);
  assert.equal(en.match(/<li /g)?.length, 3);
});

test("emits a BreadcrumbList that matches the visible trail, home first", () => {
  const home = `${getSiteBaseUrl()}/ko`;

  assert.deepEqual(jsonLd(render("ko")).itemListElement, [
    { "@type": "ListItem", position: 1, name: "홈", item: home },
    { "@type": "ListItem", position: 2, name: "Blog", item: `${home}/blog` },
    { "@type": "ListItem", position: 3, name: "A post", item: `${home}/blog/a-post` },
  ]);
});
