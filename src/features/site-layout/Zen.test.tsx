import { act } from "react";
import { expect, it } from "vite-plus/test";
import { renderApp } from "../../test/setup";

const click = (element: Element | null) => {
  act(() => {
    element?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};

const expectZenLayout = (host: HTMLElement) => {
  const nav = host.querySelector('nav[aria-label="Primary navigation"]');
  const zen = nav?.querySelector('a[href="/zen"]');
  const main = host.querySelector("main#main-content");

  expect(zen?.textContent).toBe("Zen");
  expect(zen?.getAttribute("aria-current")).toBe("page");
  expect(main?.getAttribute("aria-label")).toBe("Zen");
  expect(main?.children).toHaveLength(1);
  expect(main?.textContent).toBe("");
  expect(host.querySelector("footer")).toBeNull();
};

it.each(["/zen", "/zen/", "/ZEN"])(
  "renders an empty, labeled Zen page at %s",
  (path) => {
    expectZenLayout(renderApp(path));
  },
);

it("keeps the shared skyline and navigation on the empty Zen route", () => {
  const host = renderApp("/zen");
  const nav = host.querySelector('nav[aria-label="Primary navigation"]');
  const zen = nav?.querySelector('a[href="/zen"]');
  const main = host.querySelector("main#main-content");
  const skyline = host.querySelector(".site-skyline");

  expectZenLayout(host);
  expect(host.querySelectorAll(".site-skyline")).toHaveLength(1);
  expect(host.querySelector(".site-tail")).not.toBeNull();
  expect(host.querySelector('a[href="#main-content"]')).not.toBeNull();

  const theme = host.querySelector<HTMLSelectElement>("#theme-preference")!;
  act(() => {
    theme.value = "light";
    theme.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(host.querySelector(".site-skyline")).toBe(skyline);

  click(nav?.querySelector('a[href="/about"]') ?? null);
  expect(main?.querySelector("h1")?.textContent).toBe("About");
  expect(main?.hasAttribute("aria-label")).toBe(false);
  expect(host.querySelector("footer")).not.toBeNull();
  expect(host.querySelector(".site-skyline")).toBe(skyline);

  click(zen ?? null);
  expect(main?.textContent).toBe("");
  expect(host.querySelector("footer")).toBeNull();
});
