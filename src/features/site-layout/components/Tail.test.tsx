import { act } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { mount } from "../../../test/setup";
import { ThemeProvider } from "../../theme/ThemeContext";
import { useTheme } from "../../theme/useTheme";
import { STORAGE_KEY } from "../../theme/theme-core";
import { TailBackground } from "./Tail";
import { deterministicOffset, tailRowCount } from "./tail-core";

const ThemeToggle = () => {
  const { setPreference } = useTheme();
  return (
    <button type="button" onClick={() => setPreference("dark")}>
      dark
    </button>
  );
};

const renderTail = () =>
  mount(
    <ThemeProvider>
      <TailBackground />
      <ThemeToggle />
    </ThemeProvider>,
  );

const stubTailRects = (available: number, row: number) =>
  vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: Element) {
      const height = this.classList.contains("site-tail")
        ? available
        : this.classList.contains("site-tail__row")
          ? row
          : 0;
      return { height, width: 960 } as DOMRect;
    });

const click = (element: Element | null) => {
  act(() => {
    element?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("uses every light phase once without duplicate SVG IDs", () => {
  const offsets = Array.from({ length: 120 }, (_, index) =>
    deterministicOffset(index),
  );
  expect(offsets[0]).toBe(0);
  expect(new Set(offsets).size).toBe(120);
  expect(offsets.every((offset) => offset % 8 === 0 && offset < 960)).toBe(
    true,
  );
  expect(deterministicOffset(120)).toBe(offsets[0]);
  expect(tailRowCount(151, 50)).toBe(4);
  expect(tailRowCount(150, 0)).toBe(1);
});

it("renders buildings once and lights at offset and offset-960", () => {
  stubTailRects(150, 50);
  localStorage.setItem(STORAGE_KEY, "light");
  const host = renderTail();
  const rows = host.querySelectorAll(".site-tail__row");
  expect(rows).toHaveLength(3);

  const first = rows[0] as SVGSVGElement;
  expect(first.getAttribute("viewBox")).toBe("0 480 960 50");
  const images = [...first.querySelectorAll("image")];
  expect(images).toHaveLength(3);
  expect(images[0].getAttribute("href")).toContain("city-midground");
  expect(images[1].getAttribute("href")).toContain("lights-foreground");
  expect(images[2].getAttribute("href")).toContain("lights-foreground");
  expect(images[1].getAttribute("x")).toBe("0");
  expect(images[2].getAttribute("x")).toBe("-960");

  const offset = deterministicOffset(1);
  expect(offset).toBeGreaterThan(0);
  const rowImages = [...rows[1].querySelectorAll("image")];
  expect(rowImages[1].getAttribute("x")).toBe(String(offset));
  expect(rowImages[2].getAttribute("x")).toBe(String(offset - 960));

  click(host.querySelector("button"));
  expect(document.documentElement.dataset.theme).toBe("dark");
  const darkImages = [...rows[0].querySelectorAll("image")];
  expect(darkImages[1].getAttribute("href")).toContain("lights-foreground");
  expect(darkImages[1].getAttribute("href")).not.toContain(
    "lights-foreground-day",
  );
});

it("renders only the rows needed after the visible tail resizes", () => {
  let notifyResize: (() => void) | undefined;
  const disconnect = vi.fn();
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
  const rects = stubTailRects(150, 50);
  const host = renderTail();
  expect(host.querySelectorAll(".site-tail__row")).toHaveLength(3);

  const fade = stubTailRects(80, 50);
  expect(fade).toBe(rects);
  act(() => notifyResize?.());
  expect(host.querySelectorAll(".site-tail__row")).toHaveLength(2);
  expect(disconnect).not.toHaveBeenCalled();
});
