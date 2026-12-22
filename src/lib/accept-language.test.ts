import assert from "node:assert/strict";
import test from "node:test";
import { i18n } from "@/i18n-config";
import { negotiateLocale } from "./accept-language";

test("is only asked to match region-less locales", () => {
  for (const locale of i18n.locales) {
    assert.match(locale, /^[a-z]+$/);
  }
});

test("falls back to the default locale without an acceptable language", () => {
  assert.equal(negotiateLocale(null), "ko");
  assert.equal(negotiateLocale(""), "ko");
  assert.equal(negotiateLocale("ja,fr-FR;q=0.8"), "ko");
  assert.equal(negotiateLocale("en;q=0"), "ko");
  assert.equal(negotiateLocale("en;q=abc"), "ko");
  assert.equal(negotiateLocale("garbage;;;"), "ko");
});

test("selects the locale of standard browser headers", () => {
  assert.equal(negotiateLocale("en-US,en;q=0.9,ko;q=0.8"), "en");
  assert.equal(negotiateLocale("ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7"), "ko");
  assert.equal(negotiateLocale("en"), "en");
  assert.equal(negotiateLocale(" EN-us ;q=0.4, ja"), "en");
});

test("lets a wildcard stand in for a locale that is not listed", () => {
  assert.equal(negotiateLocale("ko;q=0.9,*"), "en");
  assert.equal(negotiateLocale("*"), "ko");
  assert.equal(negotiateLocale("*-KR,en;q=0.1"), "en");
});

test("refuses the regional form of a tag listed with q=0", () => {
  assert.equal(negotiateLocale("en;q=0,en-US"), "ko");
});

test("prefers an exact tag over a regional one at equal weight in either order", () => {
  assert.equal(negotiateLocale("ko-KR,en"), "en");
  assert.equal(negotiateLocale("en,ko-KR"), "en");
});

test("lets a later bare tag override the weight of its regional form", () => {
  assert.equal(negotiateLocale("ko-KR,en;q=0.9,ko;q=0.8"), "en");
});

test("breaks equal weights by header order and reads only an exact q parameter", () => {
  assert.equal(negotiateLocale("en;q=0.5,ko;q=0.5"), "en");
  assert.equal(negotiateLocale("ko;q=0.5,en;q=0.5"), "ko");
  assert.equal(negotiateLocale("en; q=0.1,ko;q=0.5"), "en");
  assert.equal(negotiateLocale("en;q ,ko;q=0.5"), "ko");
});

test("ranks a repeated tag by its last position among equal weights", () => {
  assert.equal(negotiateLocale("ko,en,ko"), "en");
  assert.equal(negotiateLocale("en,ko,en"), "ko");
});
