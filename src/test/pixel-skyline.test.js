import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vite-plus/test";

const readSvg = (file) =>
  new DOMParser().parseFromString(
    readFileSync(resolve(process.cwd(), file), "utf8"),
    "image/svg+xml",
  ).documentElement;
const source = readSvg("assets/city/pixel-skyline.svg");
const themes = ["day", "night"];
const groups = [
  "bg",
  "stars",
  "sun-moon",
  "clouds",
  "city-background",
  "city-midground",
  "city-foreground",
];
const masters = [...source.children].filter((element) =>
  element.id.includes("-shape-"),
);
const instances = (svg, theme) => [
  ...svg.querySelector(`#${theme}`).querySelectorAll("use"),
];
const isVisible = (element, layer) => {
  for (
    let current = element;
    current !== layer;
    current = current.parentElement
  ) {
    if (current.getAttribute("style")?.includes("display:none")) {
      return false;
    }
  }
  return true;
};
const masterFor = (use) =>
  masters.find((master) => `#${master.id}` === use.getAttribute("href"));

it("keeps 30 visible, editable masters on dedicated disjoint pages", () => {
  const pages = [...source.getElementsByTagName("inkscape:page")];
  const [, , pageWidth, pageHeight] = source
    .getAttribute("viewBox")
    .split(/\s+/)
    .map(Number);
  expect(pages).toHaveLength(32);
  expect(
    pages.slice(0, 2).map((page) => [page.id, page.getAttribute("x")]),
  ).toEqual([
    ["page-day", "0"],
    ["page-night", "1200"],
  ]);
  expect(source.getAttribute("viewBox")).toBe("0 0 960 530");
  for (const page of pages.slice(0, 2)) {
    expect([page.getAttribute("width"), page.getAttribute("height")]).toEqual([
      String(pageWidth),
      String(pageHeight),
    ]);
  }
  expect(source.querySelectorAll("defs path")).toHaveLength(0);
  expect(masters).toHaveLength(30);
  expect(new Set(masters.map((master) => master.id)).size).toBe(30);
  for (const [index, master] of masters.entries()) {
    const page = pages[index + 2];
    const x = 2400 + (index % 5) * 1200;
    const y = Math.floor(index / 5) * 600;
    expect(page.id).toBe(`page-${master.id}`);
    expect(page.getAttribute("inkscape:label")).toBe(master.id);
    expect(["x", "y", "width"].map((key) => page.getAttribute(key))).toEqual([
      String(x),
      String(y),
      String(pageWidth),
    ]);
    const height = Number(page.getAttribute("height"));
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThanOrEqual(pageHeight);
    expect(master.getAttribute("transform").match(/\d+/g).map(Number)).toEqual(
      y === 0 ? [x] : [x, y],
    );
    expect(master.firstElementChild.tagName).toBe("path");
    expect(
      [...master.children].every((child) => child.tagName === "path"),
    ).toBe(true);
    expect(master.getAttribute("style") ?? "").not.toContain("display:none");
  }
  for (const [index, page] of pages.entries()) {
    const x = Number(page.getAttribute("x"));
    const y = Number(page.getAttribute("y"));
    const width = Number(page.getAttribute("width"));
    const height = Number(page.getAttribute("height"));
    for (const other of pages.slice(index + 1)) {
      const ox = Number(other.getAttribute("x"));
      const oy = Number(other.getAttribute("y"));
      const otherWidth = Number(other.getAttribute("width"));
      const otherHeight = Number(other.getAttribute("height"));
      expect(
        x + width <= ox ||
          ox + otherWidth <= x ||
          y + height <= oy ||
          oy + otherHeight <= y,
      ).toBe(true);
    }
  }
});

it("keeps the day and night clones colored independently at their original coordinates", () => {
  for (const theme of themes) {
    const layer = source.querySelector(`#${theme}`);
    expect(layer.getAttribute("inkscape:groupmode")).toBe("layer");
    expect(layer.getAttribute("style")).toContain("display:inline");
    expect(layer.getAttribute("transform")).toBe(
      theme === "night" ? "translate(1200)" : null,
    );
    expect(
      [...layer.children].filter((e) => e.tagName === "g").map((e) => e.id),
    ).toEqual(
      (theme === "day"
        ? ["bg", "stars", "sun-moon", "clouds", ...groups.slice(4)]
        : groups
      ).map((group) =>
        group === "sun-moon"
          ? theme === "day"
            ? "sun-day"
            : "moon"
          : group === "clouds"
            ? theme === "day"
              ? "g90"
              : "g89"
            : `${group}${theme === "day" ? "-day" : ""}`,
      ),
    );
    const uses = instances(source, theme);
    expect(uses).toHaveLength(30);
    expect(uses.filter((use) => isVisible(use, layer))).toHaveLength(
      theme === "day" ? 29 : 30,
    );
    for (const use of uses) {
      const master = masterFor(use);
      expect(master, `unresolved ${use.getAttribute("href")}`).toBeDefined();
      const [x, y = 0] = master
        .getAttribute("transform")
        .match(/\d+/g)
        .map(Number);
      const [offsetX, offsetY = 0] = use
        .getAttribute("transform")
        .match(/-\d+/g)
        .map(Number);
      expect([offsetX, offsetY + 0]).toEqual([-x, -y + 0]);
      expect(use.getAttribute("fill")).toMatch(/^#[0-9a-f]{6}$/);
    }
    for (const depth of ["background", "midground", "foreground"]) {
      const suffix = theme === "day" ? "-day" : "";
      expect(
        layer.querySelector(
          `#city-${depth}${suffix} #lights-${depth}${suffix}`,
        ),
      ).not.toBeNull();
    }
  }
  expect(source.querySelector("#day rect")).toBeNull();
  expect(source.querySelector("#night rect")).toBeNull();
  expect(
    source.querySelector("#stars-day-hidden")?.getAttribute("style"),
  ).toContain("display:none");
  expect(source.querySelector("#g89")?.getAttribute("style")).toContain(
    "display:inline",
  );
  const [day, night] = themes.map((theme) => instances(source, theme));
  expect(new Set(day.map((use) => use.getAttribute("href")))).toEqual(
    new Set(night.map((use) => use.getAttribute("href"))),
  );
  expect(new Set(night.map((use) => use.getAttribute("href")))).toEqual(
    new Set(masters.map((master) => `#${master.id}`)),
  );
  expect(day.map((use) => use.getAttribute("fill"))).not.toEqual(
    night.map((use) => use.getAttribute("fill")),
  );
});

it("exports standalone theme artwork without master-page bleed or broken references", () => {
  for (const theme of themes) {
    const exported = readSvg(`src/assets/city/pixel-skyline-${theme}.svg`);
    expect(exported.getAttribute("viewBox")).toBe("0 0 960 530");
    expect(exported.querySelectorAll("use")).toHaveLength(0);
    const other = exported.querySelector(
      `#${theme === "day" ? "night" : "day"}`,
    );
    expect(
      [...other.querySelectorAll("path")].every(
        (path) => !isVisible(path, other),
      ),
    ).toBe(true);
    expect(exported.querySelectorAll("defs path")).toHaveLength(0);
    expect(
      [...exported.children]
        .filter((element) => element.tagName === "g")
        .map((element) => element.id),
    ).toEqual(themes);
    const layer = exported.querySelector(`#${theme}`);
    for (const use of instances(source, theme)) {
      const rendered = layer.querySelector(`#${use.id}`);
      expect(rendered, `missing flattened ${use.id}`).not.toBeNull();
      expect(rendered.querySelector("path")?.getAttribute("d")).toBe(
        masterFor(use).querySelector("path").getAttribute("d"),
      );
      expect(rendered.getAttribute("style")).toContain(
        use.getAttribute("fill"),
      );
      expect(isVisible(rendered, layer)).toBe(
        isVisible(use, source.querySelector(`#${theme}`)),
      );
    }
    expect(layer.querySelector("#rect1")).toBeNull();
  }
});

it("derives every repeatable tail from its own full-size skyline", () => {
  const height = 50;
  for (const theme of ["", "-day", "-night"]) {
    const stem = `src/assets/city/pixel-skyline${theme}`;
    const full = readSvg(`${stem}.svg`);
    const [x, y, width, pageHeight] = full
      .getAttribute("viewBox")
      .split(/\s+/)
      .map(Number);
    expect(pageHeight).toBe(530);
    expect(full.getAttribute("preserveAspectRatio")).toBeNull();
    const cropped = readSvg(`${stem}-tail.svg`);
    expect(cropped.getAttribute("height")).toBe(String(height));
    expect(cropped.getAttribute("viewBox")).toBe(
      `${x} ${y + pageHeight - height} ${width} ${height}`,
    );
    expect(cropped.getAttribute("preserveAspectRatio")).toBe("none");
    expect(cropped.children.length).toBe(full.children.length);
  }
});

it("offsets only light groups across 120 clipped strips and wraps both themes", () => {
  let sharedShifts;
  for (const theme of themes) {
    const original = readSvg(`src/assets/city/pixel-skyline-${theme}-tail.svg`);
    const sprite = readSvg(
      `src/assets/city/pixel-skyline-${theme}-tail-sprite.svg`,
    );
    const [x, y, width, height] = original
      .getAttribute("viewBox")
      .split(/\s+/)
      .map(Number);
    expect(sprite.getAttribute("viewBox")).toBe(
      `${x} ${y} ${width} ${height * 120}`,
    );
    expect(sprite.getAttribute("preserveAspectRatio")).toBe("none");
    const defs = sprite.querySelector("defs");
    const ids = [...sprite.querySelectorAll("[id]")].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(defs.querySelectorAll('[id^="lights-"]')).toHaveLength(3);
    const strips = [...sprite.children].filter(
      (node) => node.tagName === "svg",
    );
    expect(strips).toHaveLength(120);
    const parts = [...defs.children].filter((node) =>
      node.id.startsWith("tail-part-"),
    );
    const lightIds = parts
      .filter((part) => part.querySelector('[id^="lights-"]'))
      .map((part) => part.id);
    const buildingIds = parts
      .filter(
        (part) => part.querySelector("path") && !lightIds.includes(part.id),
      )
      .map((part) => part.id);
    expect(buildingIds.length).toBeGreaterThan(0);
    expect(lightIds).toHaveLength(3);
    const shifts = strips.map((strip) => {
      const offsets = [
        ...strip.querySelectorAll(`use[href="#${lightIds[0]}"]`),
      ].map((use) => Number(use.getAttribute("transform").match(/-?\d+/)[0]));
      expect(offsets).toHaveLength(offsets.at(-1) ? 2 : 1);
      return offsets.at(-1);
    });
    expect(shifts[0]).toBe(0);
    expect(shifts.at(-1)).toBe(width - 8);
    expect(new Set(shifts)).toEqual(
      new Set(Array.from({ length: 120 }, (_, i) => i * 8)),
    );
    expect(shifts.some((shift, row) => row > 0 && shift !== row * 8)).toBe(
      true,
    );
    if (sharedShifts) {
      expect(shifts).toEqual(sharedShifts);
    }
    sharedShifts = shifts;
    for (const [row, strip] of strips.entries()) {
      expect(strip.getAttribute("viewBox")).toBe(
        original.getAttribute("viewBox"),
      );
      expect(strip.getAttribute("y")).toBe(String(y + row * height));
      expect(strip.getAttribute("overflow")).toBe("hidden");
      const uses = [...strip.querySelectorAll("use")];
      for (const id of buildingIds) {
        expect(
          uses
            .filter((use) => use.getAttribute("href") === `#${id}`)
            .map((use) => use.getAttribute("transform")),
        ).toEqual(["translate(0)"]);
      }
      for (const id of lightIds) {
        expect(
          uses
            .filter((use) => use.getAttribute("href") === `#${id}`)
            .map((use) =>
              Number(use.getAttribute("transform").match(/-?\d+/)[0]),
            ),
        ).toEqual(shifts[row] ? [shifts[row] - width, shifts[row]] : [0]);
      }
    }
    expect(120 * 8).toBe(width);
  }
});

it("crops varying viewBox origins and page heights and rejects invalid sources", () => {
  const dir = mkdtempSync(join(tmpdir(), "skyline-tail-"));
  const input = join(dir, "full.svg");
  const output = join(dir, "tail.svg");
  const crop = (height) =>
    execFileSync("python3", [
      ".inkscape/skyline-tail.py",
      input,
      output,
      String(height),
    ]);
  try {
    for (const [viewBox, expected] of [
      ["10 20 960 530", "10 500 960 50"],
      ["-5 -20 720 600", "-5 530 720 50"],
    ]) {
      writeFileSync(
        input,
        `<svg xmlns="http://www.w3.org/2000/svg" height="600" viewBox="${viewBox}"><path d="M0 0"/></svg>`,
      );
      crop(50);
      const cropped = readSvg(output);
      expect(cropped.getAttribute("viewBox")).toBe(expected);
      expect(cropped.getAttribute("height")).toBe("50");
      expect(cropped.getAttribute("preserveAspectRatio")).toBe("none");
      expect(cropped.querySelector("path").getAttribute("d")).toBe("M0 0");
    }
    writeFileSync(
      input,
      '<svg xmlns="http://www.w3.org/2000/svg" height="40" viewBox="0 0 960 40"/>',
    );
    expect(() => crop(50)).toThrow(/exceeds source viewBox height/);
    writeFileSync(
      input,
      '<svg xmlns="http://www.w3.org/2000/svg" height="40"/>',
    );
    expect(() => crop(50)).toThrow(/root viewBox must contain/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
