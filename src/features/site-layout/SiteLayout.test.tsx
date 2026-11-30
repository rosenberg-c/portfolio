import { act } from "react";
import { useNavigate } from "react-router";
import { expect, it } from "vite-plus/test";
import { ThemeProvider } from "../theme/ThemeContext";
import { createAppStub, mount, renderApp } from "../../test/setup";
import { SiteLayout } from "./SiteLayout";

const HistoryControls = () => {
  const navigate = useNavigate();
  return (
    <div>
      <button type="button" data-testid="back" onClick={() => navigate(-1)}>
        Back
      </button>
      <button type="button" data-testid="forward" onClick={() => navigate(1)}>
        Forward
      </button>
      <button
        type="button"
        data-testid="replace"
        onClick={() => navigate("/contact", { replace: true })}
      >
        Replace
      </button>
    </div>
  );
};

const HistoryLayout = () => (
  <>
    <HistoryControls />
    <SiteLayout />
  </>
);

const HistoryStub = createAppStub(HistoryLayout);

const renderHistoryApp = (entries: string[], index = 0) =>
  mount(
    <ThemeProvider>
      <HistoryStub initialEntries={entries} initialIndex={index} />
    </ThemeProvider>,
  );

const scrollPane = (pane: HTMLElement, top: number) => {
  // Happy DOM does not emit scroll events for scrollTop writes.
  pane.scrollTop = top;
  act(() => {
    pane.dispatchEvent(new Event("scroll"));
  });
};

const click = (element: Element | null) => {
  act(() => {
    element?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};

it("keeps the header outside the page scroll pane and resets scroll on navigation", () => {
  const host = renderApp();
  const shell = host.querySelector(".site-shell")!;
  const pane = shell.querySelector<HTMLElement>(".site-scroll-pane")!;
  const header = shell.querySelector("header")!;
  const main = shell.querySelector("main#main-content")!;

  expect(header.parentElement).toBe(shell);
  expect(pane.parentElement).toBe(shell);
  expect(pane.contains(header)).toBe(false);
  expect(pane.contains(main)).toBe(true);
  expect(pane.contains(shell.querySelector("footer"))).toBe(true);

  pane.scrollTop = 120;
  act(() => {
    main.querySelector<HTMLAnchorElement>('a[href="/projects"]')!.click();
  });
  expect(main.querySelector("h1")?.textContent).toBe("Projects");
  expect(pane.scrollTop).toBe(0);
  expect(shell.querySelector(".site-scroll-pane")).toBe(pane);

  pane.scrollTop = 120;
  act(() => {
    header.querySelector<HTMLAnchorElement>('a[href="/zen"]')!.click();
  });
  expect(pane.scrollTop).toBe(0);
  expect(pane.contains(shell.querySelector("footer"))).toBe(false);
});

it("restores POP scroll positions across multiple history entries", () => {
  const host = renderHistoryApp(["/"]);
  const pane = host.querySelector<HTMLElement>(".site-scroll-pane")!;

  scrollPane(pane, 80);
  click(host.querySelector('a[href="/about"]'));
  expect(pane.scrollTop).toBe(0);

  scrollPane(pane, 140);
  click(host.querySelector('a[href="/projects"]'));
  expect(pane.scrollTop).toBe(0);

  scrollPane(pane, 200);
  click(host.querySelector('[data-testid="back"]'));
  expect(pane.scrollTop).toBe(140);

  click(host.querySelector('[data-testid="back"]'));
  expect(pane.scrollTop).toBe(80);

  click(host.querySelector('[data-testid="forward"]'));
  expect(pane.scrollTop).toBe(140);

  click(host.querySelector('[data-testid="forward"]'));
  expect(pane.scrollTop).toBe(200);
});

it("captures scroll without a scroll event before PUSH and restores it on POP", () => {
  const host = renderHistoryApp(["/"]);
  const pane = host.querySelector<HTMLElement>(".site-scroll-pane")!;

  // No scroll event is dispatched for this write.
  pane.scrollTop = 137;
  click(host.querySelector('a[href="/about"]'));
  expect(host.querySelector("main h1")?.id).toBe("about-title");
  expect(pane.scrollTop).toBe(0);

  click(host.querySelector('[data-testid="back"]'));
  expect(host.querySelector("main h1")?.id).toBe("home-hero-title");
  expect(pane.scrollTop).toBe(137);
});

it("resets the pane on REPLACE and restores that entry on POP", () => {
  const host = renderHistoryApp(["/", "/about"], 1);
  const pane = host.querySelector<HTMLElement>(".site-scroll-pane")!;

  scrollPane(pane, 140);
  click(host.querySelector('[data-testid="replace"]'));
  expect(host.querySelector("main h1")?.textContent).toBe("Get in touch");
  expect(pane.scrollTop).toBe(0);

  scrollPane(pane, 90);
  click(host.querySelector('[data-testid="back"]'));
  expect(pane.scrollTop).toBe(0);

  click(host.querySelector('[data-testid="forward"]'));
  expect(host.querySelector("main h1")?.textContent).toBe("Get in touch");
  expect(pane.scrollTop).toBe(90);
});

it("starts a fresh mount at the top for the default history key", () => {
  const first = renderApp();
  scrollPane(first.querySelector<HTMLElement>(".site-scroll-pane")!, 120);

  const second = renderApp();
  expect(
    second.querySelector<HTMLElement>(".site-scroll-pane")!.scrollTop,
  ).toBe(0);
});

it("keeps the skip link keyboard reachable and targets the main inside the pane", () => {
  const host = renderApp();
  const skip = host.querySelector<HTMLAnchorElement>(".skip-link")!;
  const main = host.querySelector<HTMLElement>("#main-content")!;
  const pane = host.querySelector(".site-scroll-pane")!;

  skip.focus();
  expect(document.activeElement).toBe(skip);
  expect(skip.getAttribute("href")).toBe(`#${main.id}`);
  expect(main.tabIndex).toBe(-1);
  expect(pane.contains(main)).toBe(true);
});
