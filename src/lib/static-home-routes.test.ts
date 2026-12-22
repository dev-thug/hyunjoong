import assert from "node:assert/strict";
import test from "node:test";
import { assertStaticContentRoutes } from "./static-home-routes";

const HOME_ROUTES = ["/ko", "/en"];

test("accepts a prerender manifest with static Korean and English home routes", () => {
  assert.doesNotThrow(() =>
    assertStaticContentRoutes(
      {
        routes: {
          "/ko": { compute: "static" },
          "/en": { compute: "static" },
        },
      },
      HOME_ROUTES
    )
  );
});

test("fails closed when either locale home route is absent or dynamic", () => {
  assert.throws(
    () =>
      assertStaticContentRoutes(
        {
          routes: {
            "/ko": { compute: "static" },
            "/en": { compute: "dynamic" },
          },
        },
        HOME_ROUTES
      ),
    /\/en/
  );

  assert.throws(() => assertStaticContentRoutes({ routes: {} }, HOME_ROUTES), /\/ko.*\/en/);
  assert.throws(() => assertStaticContentRoutes({}, HOME_ROUTES), /\/ko.*\/en/);
});


test("published content must be prerendered, not silently left dynamic", () => {
  const paths = ["/ko/blog/example", "/en/projects/example"];
  assert.doesNotThrow(() => assertStaticContentRoutes({ routes: {
    "/ko/blog/example": { compute: "static" }, "/en/projects/example": { compute: "static" },
  } }, paths));
  assert.throws(() => assertStaticContentRoutes({ routes: {
    "/ko/blog/example": { compute: "dynamic" },
  } }, paths), /\/ko\/blog\/example.*\/en\/projects\/example/);
});
