import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vite-plus/test";

const readSource = (file) => readFileSync(resolve(process.cwd(), file), "utf8");

const ruleBody = (css, selector) => {
  expect(css).toContain(selector);
  return css.slice(css.indexOf(selector)).split("}", 1)[0];
};

const headerCss = readSource(
  "src/features/site-layout/components/SiteHeader/SiteHeader.module.css",
);
const layoutCss = readSource("src/styles/layout.css");

// Happy-dom runs no layout, so assert the scroll-container contract on the
// stylesheets themselves: the content pane scrolls, the header never does.
it("keeps the content pane as the only scrolling box", () => {
  expect(ruleBody(headerCss, ".header {")).not.toMatch(/overflow|max-height/);
  expect(ruleBody(layoutCss, ".site-scroll-pane {")).toMatch(
    /overflow-y: auto/,
  );
  // Very short viewports scroll the open menu instead of the header, capped so
  // the header still fits inside the viewport.
  const openNav = ruleBody(headerCss, '.nav[data-open="true"] {');
  expect(openNav).toMatch(/max-height: calc\(100dvh/);
  expect(openNav).toMatch(/overflow-y: auto/);
});

it("sizes each rendered skyline tail row from the responsive width", () => {
  const tailCss = ruleBody(layoutCss, ".site-tail {");
  expect(tailCss).toMatch(
    /--site-tail-row-height:\s*round\(\s*up,\s*calc\(var\(--skyline-width, 100vw\) \* 50 \/ 960\),\s*1px\s*\)/,
  );
  expect(tailCss).toContain("overflow: hidden");
  expect(ruleBody(layoutCss, ".site-tail__row {")).toContain(
    "height: var(--site-tail-row-height)",
  );
  expect(layoutCss).not.toContain("tail-sprite.svg");
});
