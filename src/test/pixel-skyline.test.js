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
  expect(pages).toHaveLength(34);
  expect(
    pages.slice(0, 2).map((page) => [page.id, page.getAttribute("x")]),
  ).toEqual([
    ["page-day", "0"],
    ["page-night", "1200"],
  ]);
  expect(
    pages
      .slice(-2)
      .map((page) => [
        page.id,
        page.getAttribute("inkscape:label"),
        page.getAttribute("x"),
      ]),
  ).toEqual([
    ["page1", "day-tail", "0"],
    ["page2", "night-tail", "1200"],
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
  const clones = [...source.children].filter(
    (element) => element.tagName === "use",
  );
  expect(clones).toHaveLength(2);
  expect(clones.map((clone) => clone.getAttribute("id"))).toEqual([
    "use2",
    "use3",
  ]);
  expect(
    clones.map((clone) =>
      clone.getAttributeNS("http://www.w3.org/1999/xlink", "href"),
    ),
  ).toEqual(["#day", "#night"]);
  expect(clones.map((clone) => clone.getAttribute("transform"))).toEqual([
    "translate(0,760.89832)",
    "translate(0,760.89832)",
  ]);
  expect(clones.map((clone) => clone.getAttribute("inkscape:label"))).toEqual([
    "day-clone",
    "night-clone",
  ]);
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
    expect(exported.querySelectorAll("use")).toHaveLength(1);
    const clone = exported.querySelector("use");
    expect(clone?.getAttributeNS("http://www.w3.org/1999/xlink", "href")).toBe(
      theme === "day" ? "#night" : "#day",
    );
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

it("derives stationary buildings and transparent lights from each exported skyline", () => {
  for (const theme of themes) {
    const suffix = theme === "day" ? "-day" : "";
    const buildings = readSvg(
      `src/assets/city/pixel-skyline-${theme}-tail-buildings.svg`,
    );
    const lights = readSvg(
      `src/assets/city/pixel-skyline-${theme}-tail-lights.svg`,
    );
    for (const svg of [buildings, lights]) {
      expect(svg.getAttribute("viewBox")).toBe("0 480 960 50");
      expect(svg.getAttribute("width")).toBe("960");
      expect(svg.getAttribute("height")).toBe("50");
      expect(svg.getAttribute("preserveAspectRatio")).toBe("none");
    }
    expect(buildings.getAttribute("shape-rendering")).toBe("crispEdges");
    expect(lights.getAttribute("shape-rendering")).toBe("crispEdges");
    expect(
      [...buildings.children]
        .filter((element) => element.tagName === "g")
        .map((element) => element.id),
    ).toEqual([`city-midground${suffix}`, `city-foreground${suffix}`]);
    expect(
      [...lights.children]
        .filter((element) => element.tagName === "g")
        .map((element) => element.id),
    ).toEqual([`lights-foreground${suffix}`]);
    expect(buildings.querySelectorAll('[id^="lights-"]')).toHaveLength(0);
    expect(buildings.querySelectorAll("path").length).toBeGreaterThan(0);
    expect(lights.querySelectorAll("path").length).toBeGreaterThan(0);
  }
});

it("validates sources and derives tail layers with tail-layers.py", () => {
  const dir = mkdtempSync(join(tmpdir(), "skyline-tail-"));
  const input = join(dir, "full.svg");
  const buildingsOutput = join(dir, "buildings.svg");
  const lightsOutput = join(dir, "lights.svg");
  const run = (theme, height = "50") =>
    execFileSync("python3", [
      ".inkscape/tail-layers.py",
      theme,
      input,
      buildingsOutput,
      lightsOutput,
      height,
    ]);
  try {
    const fullSvg = (viewBox) =>
      `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" viewBox="${viewBox}"><g id="day" style="display:inline"><g id="city-midground-day" style="display:inline"><g id="lights-midground-day"><path d="M0 0"/></g><path d="M1 1"/></g><g id="city-foreground-day"><g id="lights-foreground-day"><path d="M2 2"/></g></g></g></svg>`;
    for (const [viewBox, expected] of [
      ["10 20 960 530", "10 500 960 50"],
      ["-5 -20 720 600", "-5 530 720 50"],
    ]) {
      writeFileSync(input, fullSvg(viewBox));
      run("day");
      const croppedBuildings = readSvg(buildingsOutput);
      const croppedLights = readSvg(lightsOutput);
      expect(croppedBuildings.getAttribute("viewBox")).toBe(expected);
      expect(croppedBuildings.getAttribute("height")).toBe("50");
      expect(croppedBuildings.getAttribute("preserveAspectRatio")).toBe("none");
      expect(croppedBuildings.querySelector("path")?.getAttribute("d")).toBe(
        "M1 1",
      );
      expect(croppedLights.getAttribute("viewBox")).toBe(expected);
      expect(croppedLights.querySelector("g")?.getAttribute("id")).toBe(
        "lights-foreground-day",
      );
    }

    writeFileSync(
      input,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 40"><g id="day"/></svg>',
    );
    expect(() => run("day")).toThrow(/exceeds source viewBox height/);

    writeFileSync(
      input,
      '<svg xmlns="http://www.w3.org/2000/svg"><g id="day"/></svg>',
    );
    expect(() => run("day")).toThrow(/root viewBox must contain/);

    writeFileSync(
      input,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 530"><g id="day"/></svg>',
    );
    expect(() =>
      execFileSync("python3", [
        ".inkscape/tail-layers.py",
        "night",
        input,
        buildingsOutput,
        lightsOutput,
        "50",
      ]),
    ).toThrow(/missing 'night' layer/);

    writeFileSync(
      input,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 530"><g id="day"/></svg>',
    );
    expect(() =>
      execFileSync("python3", [
        ".inkscape/tail-layers.py",
        "sunset",
        input,
        buildingsOutput,
        lightsOutput,
        "50",
      ]),
    ).toThrow(/theme must be day or night/);

    expect(() => execFileSync("python3", [".inkscape/tail-layers.py"])).toThrow(
      /usage:/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
