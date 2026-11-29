import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vite-plus/test";

const readSource = (file) => readFileSync(resolve(process.cwd(), file), "utf8");

const ruleBody = (css, selector) => {
  const start = css.indexOf(selector);
  expect(start).not.toBe(-1);
  return css.slice(start).split("}", 1)[0];
};

const layoutCss = readSource("src/styles/layout.css");

it("lets page modules own their panel gap", () => {
  expect(ruleBody(layoutCss, ".page-panel {")).not.toMatch(/\bgap:/);

  for (const page of ["About", "Contact", "Home", "Projects"]) {
    const css = readSource(`src/pages/${page}/${page}.module.css`);
    expect(ruleBody(css, ".page {")).toMatch(/gap: var\(--space-8\)/);
  }
});

it("keeps Contact's desktop page gap at 3rem", () => {
  const contactCss = readSource("src/pages/Contact/Contact.module.css");
  const desktopCss = contactCss.slice(
    contactCss.indexOf("@media (min-width: 48rem)"),
  );

  expect(desktopCss).toContain("@media (min-width: 48rem)");
  expect(ruleBody(desktopCss, ".page {")).toMatch(/gap: var\(--space-12\)/);
});
