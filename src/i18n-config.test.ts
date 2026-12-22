import assert from "node:assert/strict";
import test from "node:test";
import { isSupportedLocale, LOCALE_COOKIE } from "@/i18n-config";

test("accepts configured locales and rejects route-like values", () => {
  assert.equal(isSupportedLocale("ko"), true);
  assert.equal(isSupportedLocale("en"), true);
  assert.equal(isSupportedLocale("images"), false);
  assert.equal(isSupportedLocale("_next"), false);
  assert.equal(isSupportedLocale(undefined), false);
});

test("shares one locale cookie contract between the proxy and the language switcher", () => {
  assert.deepEqual(LOCALE_COOKIE, { name: "NEXT_LOCALE", maxAge: 31_536_000 });
});
