import { act } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { renderApp } from "../../test/setup";
import { aboutContent } from "../About/About.content";
import { projectsContent } from "../Projects/Projects.content";
import { homeContent } from "./Home.content";
import { STORAGE_KEY } from "../../features/theme/theme-core";

afterEach(() => vi.unstubAllGlobals());

it("tracks the actual header height as the menu expands and contracts", () => {
  let notifyResize: (() => void) | undefined;
  const disconnect = vi.fn();
  let height = 80;
  let width = 940;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return {
        height: this.tagName === "HEADER" ? height : 0,
        width,
      } as DOMRect;
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        notifyResize = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    },
  );

  try {
    const host = renderApp();
    const shell = host.querySelector<HTMLElement>(".site-shell")!;
    expect(shell.style.getPropertyValue("--site-header-height")).toBe("80px");
    expect(shell.style.getPropertyValue("--skyline-width")).toBe("940px");
    width = 925;
    act(() => notifyResize?.());
    expect(shell.style.getPropertyValue("--skyline-width")).toBe("925px");
    height = 260;
    act(() => notifyResize?.());
    expect(shell.style.getPropertyValue("--site-header-height")).toBe("260px");
    height = 80;
    act(() => notifyResize?.());
    expect(shell.style.getPropertyValue("--site-header-height")).toBe("80px");
    expect(host.querySelectorAll(".site-skyline, .site-tail")).toHaveLength(2);
  } finally {
    vi.restoreAllMocks();
  }
});

it("keeps the decorative site background as theme changes", () => {
  localStorage.setItem(STORAGE_KEY, "light");
  const host = renderApp();
  const skyline = host.querySelector<HTMLElement>(".site-skyline");
  expect(skyline?.getAttribute("aria-hidden")).toBe("true");
  const artwork = skyline?.querySelector("svg");
  const clouds = artwork?.querySelector("#g90");
  const track = skyline?.querySelector(".site-skyline__cloud-track");
  expect(track?.firstElementChild).toBe(clouds);
  expect(
    [...(track?.querySelectorAll("use") ?? [])].map((copy) => [
      copy.getAttribute("href"),
      copy.getAttribute("x"),
    ]),
  ).toEqual([
    ["#g90", "-960"],
    ["#g90", "960"],
  ]);
  expect(artwork?.querySelector("#city-background-day")).not.toBeNull();
  const tail = host.querySelector<HTMLElement>(".site-tail");
  expect(tail?.getAttribute("aria-hidden")).toBe("true");
  expect(document.documentElement.dataset.theme).toBe("light");

  const select = host.querySelector<HTMLSelectElement>("#theme-preference")!;
  act(() => {
    select.value = "dark";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(host.querySelector(".site-skyline")).toBe(skyline);
  const nightArtwork = skyline?.querySelector("svg");
  const nightTrack = skyline?.querySelector(".site-skyline__cloud-track");
  expect(nightTrack?.firstElementChild?.id).toBe("g89");
  expect(
    [...(nightTrack?.querySelectorAll("use") ?? [])].map((copy) => [
      copy.getAttribute("href"),
      copy.getAttribute("x"),
    ]),
  ).toEqual([
    ["#g89", "-960"],
    ["#g89", "960"],
  ]);
  expect(nightArtwork?.querySelector("#city-background")).not.toBeNull();
  expect(nightArtwork?.querySelector("#g90")).toBeNull();
  expect(host.querySelector(".site-tail")).toBe(tail);
});

it("renders a shared accessible header and routes hero actions", () => {
  const host = renderApp();

  const nav = host.querySelector('nav[aria-label="Primary navigation"]');
  const main = host.querySelector("main#main-content");
  expect(nav?.querySelectorAll("a")).toHaveLength(5);
  expect(host.querySelector('a[href="#main-content"]')?.textContent).toBe(
    "Skip to main content",
  );
  expect(main?.getAttribute("tabindex")).toBe("-1");
  expect(host.querySelector("header label select")).not.toBeNull();
  expect(nav?.querySelector("select")).toBeNull();
  expect(main?.querySelector("h1")?.textContent).toBe(homeContent.hero.title);

  const projects = main?.querySelector('a[href="/projects"]');
  expect(projects?.textContent).toBe("View projects");
  act(() => {
    projects?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(main?.querySelector("h1")?.textContent).toBe(projectsContent.title);
  expect(
    nav?.querySelector('a[href="/projects"]')?.getAttribute("aria-current"),
  ).toBe("page");

  const home = nav?.querySelector('a[href="/"]');
  act(() => {
    home?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  const contact = main?.querySelector('a[href="/contact"]');
  expect(contact?.textContent).toBe("Get in touch");
  act(() => {
    contact?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(main?.querySelector("h1")?.textContent).toBe("Get in touch");
  expect(
    nav?.querySelector('a[href="/contact"]')?.getAttribute("aria-current"),
  ).toBe("page");
});

it("shows the About preview below the hero and links to the About page", () => {
  const host = renderApp();

  const main = host.querySelector("main#main-content");
  const panel = main?.querySelector(".container > div");
  expect(panel?.tagName).toBe("DIV");
  expect(panel?.children).toHaveLength(3);
  const sections = panel?.querySelectorAll(":scope > section");
  expect(sections).toHaveLength(3);
  expect(sections?.[0]?.querySelector("h1")?.textContent).toBe(
    homeContent.hero.title,
  );
  const preview = sections?.[1];
  expect(preview?.getAttribute("aria-labelledby")).toBe("home-about-title");
  expect(preview?.querySelector("h2")?.textContent).toBe(aboutContent.title);
  expect(preview?.textContent).toContain(aboutContent.bio);
  expect(preview?.querySelector("h3")?.textContent).toBe(
    aboutContent.skillsHeading,
  );
  expect(preview?.querySelector("ul li")?.textContent).toBe(
    aboutContent.skills[0],
  );
  expect(preview?.textContent).toContain(aboutContent.educationHeading);
  expect(preview?.textContent).toContain(aboutContent.school);
  expect(preview?.textContent).toContain(aboutContent.dates);
  expect(preview?.querySelector('[aria-hidden="true"]')).not.toBeNull();

  const aboutLink = preview?.querySelector('a[href="/about"]');
  expect(aboutLink?.textContent).toBe("More about me");
  act(() => {
    aboutLink?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(main?.querySelector("h1")?.textContent).toBe(aboutContent.title);
  expect(main?.querySelector('a[href="/about"]')).toBeNull();
});

it("shows selected Projects after About and routes View all to the full page", () => {
  const host = renderApp();

  const main = host.querySelector("main#main-content");
  const sections = main?.querySelectorAll("section");
  expect(sections).toHaveLength(3);
  expect(sections?.[1]?.getAttribute("aria-labelledby")).toBe(
    "home-about-title",
  );
  const preview = sections?.[2];
  expect(preview?.getAttribute("aria-labelledby")).toBe("home-projects-title");
  expect(preview?.querySelector("h2")?.textContent).toBe(projectsContent.title);
  const list = preview?.querySelector("ul");
  expect(list?.classList.contains("app-grid")).toBe(true);
  const cards = list?.querySelectorAll(":scope > li");
  expect(cards).toHaveLength(2);
  projectsContent.projects.slice(0, 2).forEach((project, index) => {
    const card = cards?.[index]?.querySelector("article");
    expect(card?.querySelector("h3")?.textContent).toBe(project.title);
    expect(card?.querySelector("p")?.textContent).toBe(project.description);
    const stack = card?.querySelector("ul");
    expect(stack?.getAttribute("aria-label")).toBe(projectsContent.stackLabel);
    expect(
      Array.from(stack?.querySelectorAll("li") ?? [], (li) => li.textContent),
    ).toEqual([...project.stack]);
    const image = card?.querySelector("article > div img");
    if ("screenshotLightUrl" in project && project.screenshotLightUrl) {
      expect(image?.getAttribute("src")).toBe(project.screenshotLightUrl);
      expect(image?.getAttribute("alt")).toBe(`Screenshot of ${project.title}`);
      expect(card?.querySelector('[aria-hidden="true"]')).toBeNull();
    } else {
      expect(image).toBeNull();
      expect(card?.querySelector('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(card?.querySelector("h3 a")).toBeNull();
    expect(
      Array.from(card?.querySelectorAll("p") ?? [], (p) => p.textContent),
    ).toEqual([
      project.description,
      ...("type" in project && project.type ? [project.type] : []),
    ]);
    expect(
      Array.from(card?.querySelectorAll("a") ?? [], (link) => [
        link.textContent,
        link.getAttribute("href"),
      ]),
    ).toEqual([
      ...("appUrl" in project && project.appUrl
        ? [[projectsContent.appLink, project.appUrl]]
        : []),
      ...("projectUrl" in project && project.projectUrl
        ? [["Source code", project.projectUrl]]
        : []),
    ]);
  });
  const viewAll = preview?.querySelector('a[href="/projects"]');
  expect(viewAll?.textContent).toBe(homeContent.projects.cta);
  act(() => {
    viewAll?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(main?.querySelector("h1")?.textContent).toBe(projectsContent.title);
  expect(main?.querySelectorAll("article")).toHaveLength(
    projectsContent.projects.length,
  );
});
