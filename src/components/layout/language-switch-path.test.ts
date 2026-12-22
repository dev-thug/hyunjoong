import assert from "node:assert/strict";
import test from "node:test";
import { getLanguageSwitchPath } from "./language-switch-path";

const BOTH = ["ko", "en", "x-default"];
const KO_ONLY = ["ko", "x-default"];

test("switches to the same page when the translation is published", () => {
  assert.equal(getLanguageSwitchPath("/ko", "en", BOTH), "/en");
  assert.equal(getLanguageSwitchPath("/en/blog/a-post", "ko", BOTH), "/ko/blog/a-post");
  assert.equal(getLanguageSwitchPath("/ko/blog/page/2", "en", BOTH), "/en/blog/page/2");
});

test("leads to the section when the page has no translation", () => {
  assert.equal(getLanguageSwitchPath("/ko/blog/korean-only", "en", KO_ONLY), "/en/blog");
  assert.equal(getLanguageSwitchPath("/ko/blog/page/7", "en", KO_ONLY), "/en/blog");
  assert.equal(getLanguageSwitchPath("/ko/projects/korean-only", "en", KO_ONLY), "/en/projects");
});

test("keeps the path on pages that publish no hreflang and adds a missing locale", () => {
  assert.equal(getLanguageSwitchPath("/ko/blog/search", "en", []), "/en/blog/search");
  assert.equal(getLanguageSwitchPath("/", "en", []), "/en");
  assert.equal(getLanguageSwitchPath("/unknown/page", "en", []), "/en/unknown/page");
});
