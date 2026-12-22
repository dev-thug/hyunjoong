import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import JsonLd from "./JsonLd";

test("renders JSON-LD in a script tag that the payload cannot close", () => {
  const markup = renderToStaticMarkup(
    <JsonLd data={{ "@type": "Thing", name: "</script><script>alert(1)" }} />
  );

  assert.equal(
    markup,
    '<script type="application/ld+json">{"@type":"Thing","name":"\\u003c/script>\\u003cscript>alert(1)"}</script>'
  );
});
