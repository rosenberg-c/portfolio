import { afterEach, expect, it } from "vite-plus/test";
import {
  MAX_CAPTURE_HEIGHT,
  measureCaptureHeight,
  stabilizeCaptureHeight,
} from "../../.screenshot-puppeteer/screenshot.mjs";

const added = [];

afterEach(() => {
  for (const element of added.splice(0)) {
    element.remove();
  }
});

const layout = (headerHeight, paneScrollHeight) => {
  const header = document.createElement("header");
  const pane = document.createElement("div");
  pane.className = "site-scroll-pane";
  document.body.append(header, pane);
  added.push(header, pane);

  header.getBoundingClientRect = () => ({ height: headerHeight });
  const setPaneHeight = (height) => {
    Object.defineProperty(pane, "scrollHeight", {
      configurable: true,
      value: height,
    });
  };
  setPaneHeight(paneScrollHeight);

  return { document, pane, setPaneHeight };
};

it("measures the fixed header plus all scroll-pane content", () => {
  const { document: page } = layout(72, 1840);
  expect(measureCaptureHeight(900, MAX_CAPTURE_HEIGHT, page)).toBe(1912);
});

it("keeps the initial viewport height as a floor", () => {
  const { document: page } = layout(64, 300);
  expect(measureCaptureHeight(900, MAX_CAPTURE_HEIGHT, page)).toBe(900);
});

it("remeasures after a resize-triggered reflow", () => {
  const { document: page, setPaneHeight } = layout(72, 1000);
  expect(measureCaptureHeight(900, MAX_CAPTURE_HEIGHT, page)).toBe(1072);

  setPaneHeight(1400);
  expect(measureCaptureHeight(900, MAX_CAPTURE_HEIGHT, page)).toBe(1472);
});

it("rejects unbounded growth and missing layout boxes", () => {
  const { document: page, pane } = layout(72, MAX_CAPTURE_HEIGHT);
  expect(() => measureCaptureHeight(900, MAX_CAPTURE_HEIGHT, page)).toThrow(
    /exceeds/,
  );

  pane.remove();
  expect(() => measureCaptureHeight(900, MAX_CAPTURE_HEIGHT, page)).toThrow(
    /scroll pane/,
  );
});

// Injects just the two page operations the reflow loop needs. Measurements
// are consumed in order and then held at the last value.
const fakeReflowPage = (heights, initialHeight = 900) => {
  const queue = [...heights];
  const viewports = [];
  let last = initialHeight;
  let measures = 0;
  return {
    viewports,
    get measures() {
      return measures;
    },
    api: {
      measure: async () => {
        measures += 1;
        if (queue.length) {
          last = queue.shift();
        }
        return last;
      },
      setViewport: async (height) => {
        viewports.push(height);
      },
    },
  };
};

it("shrinks the viewport when the measured layout contracts", async () => {
  const fake = fakeReflowPage([1400, 1200, 1200, 1200]);
  const height = await stabilizeCaptureHeight(
    { height: 900 },
    MAX_CAPTURE_HEIGHT,
    fake.api,
  );

  expect(height).toBe(1200);
  expect(fake.viewports).toEqual([1400, 1200]);
  expect(fake.measures).toBe(4);
});

it("stabilizes after several growth passes", async () => {
  const fake = fakeReflowPage([1000, 1300, 1600, 1600, 1600]);
  const height = await stabilizeCaptureHeight(
    { height: 900 },
    MAX_CAPTURE_HEIGHT,
    fake.api,
  );

  expect(height).toBe(1600);
  expect(fake.viewports).toEqual([1000, 1300, 1600]);
  // Two equal measurements at the final height are required before capture.
  expect(fake.measures).toBe(5);
});

it("fails after five passes when the height keeps oscillating", async () => {
  const fake = fakeReflowPage([1000, 900, 1000, 900, 1000]);
  await expect(
    stabilizeCaptureHeight({ height: 900 }, MAX_CAPTURE_HEIGHT, fake.api),
  ).rejects.toThrow(/did not stabilize/);

  expect(fake.measures).toBe(5);
  expect(fake.viewports).toEqual([1000, 900, 1000, 900, 1000]);
});
