import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectCover, { getProjectCoverAspectRatio } from "./ProjectCover";

const project = { title: "Example", image: "/images/projects/example.webp" };
const sizes = "100vw";

test("sizes the cover frame from the project slug", () => {
  assert.equal(getProjectCoverAspectRatio("genomic-prediction-app"), "1440 / 804");
  assert.equal(getProjectCoverAspectRatio("mamma"), "16 / 10");
});

test("lazy-loads a cover unless the caller marks it as the page's priority image", () => {
  const lazy = renderToStaticMarkup(
    <ProjectCover project={project} lang="ko" sizes={sizes} />
  );
  assert.match(lazy, /loading="lazy"/);
  assert.doesNotMatch(lazy, /fetchpriority/i);

  const priority = renderToStaticMarkup(
    <ProjectCover project={project} lang="ko" sizes={sizes} priority />
  );
  assert.match(priority, /loading="eager"/);
  assert.match(priority, /fetchpriority="high"/i);
});

test("describes the cover in the page language", () => {
  const alt = (markup: string) => /alt="([^"]*)"/.exec(markup)?.[1];

  assert.equal(
    alt(renderToStaticMarkup(<ProjectCover project={project} lang="ko" sizes={sizes} />)),
    "Example 프로젝트 대표 이미지"
  );
  assert.equal(
    alt(renderToStaticMarkup(<ProjectCover project={project} lang="en" sizes={sizes} />)),
    "Showcase image for Example"
  );
  assert.equal(
    alt(
      renderToStaticMarkup(
        <ProjectCover
          project={project}
          lang="en"
          sizes={sizes}
          englishAltLabel="Cover illustration"
        />
      )
    ),
    "Cover illustration for Example"
  );
});

test("always covers the frame and appends caller classes", () => {
  assert.match(
    renderToStaticMarkup(<ProjectCover project={project} lang="en" sizes={sizes} />),
    /class="object-cover"/
  );
  assert.match(
    renderToStaticMarkup(
      <ProjectCover project={project} lang="en" sizes={sizes} className="md:grayscale" />
    ),
    /class="object-cover md:grayscale"/
  );
});
