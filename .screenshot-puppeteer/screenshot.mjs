import { lookup } from "node:dns/promises";
import { mkdir } from "node:fs/promises";
import { dirname, extname, join, parse, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// The app scrolls inside a fixed-height pane. Flatten only the screenshot so
// fullPage captures all content without changing the served app styles.
export const CAPTURE_CSS = `
html, body, #root {
  height: auto !important;
  overflow: visible !important;
}

.site-shell {
  height: auto !important;
  min-height: 100vh !important;
}

.site-scroll-pane {
  overflow: visible !important;
}

.site-skyline,
.site-tail,
header {
  position: absolute !important;
}

.site-tail {
  bottom: 0 !important;
}
`;

async function resolveTarget(rawUrl) {
  const url = new URL(rawUrl);
  if (url.hostname === "host.docker.internal") {
    // Vite permits IP hosts without opening its allowedHosts to other names.
    const { address } = await lookup(url.hostname, { family: 4 });
    url.hostname = address;
  }
  return url.toString();
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled([...document.images].map((img) => img.decode()));

    // Let ResizeObserver and the reflow it triggers land before capture.
    await new Promise((done) => {
      requestAnimationFrame(() => requestAnimationFrame(done));
    });
  });
}

async function captureTheme(page, target, path, theme) {
  const response = await page.goto(target, {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  });
  if (!response || !response.ok()) {
    throw new Error(
      `Navigation failed: ${target} (HTTP ${response?.status() ?? "no response"})`,
    );
  }

  await page.waitForFunction(
    (expected) =>
      document.documentElement.dataset.theme === expected &&
      Boolean(document.querySelector(".site-scroll-pane")),
    {},
    theme,
  );

  // Wait for network activity to settle.
  await page.waitForNetworkIdle({
    idleTime: 1000,
    timeout: 30000,
  });

  // Trigger lazy-loaded images.
  await page.evaluate(() => {
    document.querySelectorAll("img").forEach((img) => {
      img.loading = "eager";
    });
  });

  // Wait for remote images.
  await page.waitForNetworkIdle({
    idleTime: 1000,
    timeout: 30000,
  });

  await settle(page);
  await page.addStyleTag({ content: CAPTURE_CSS });
  await page.evaluate(() => {
    const pane = document.querySelector(".site-scroll-pane");
    if (pane) {
      pane.scrollTop = 0;
    }
  });
  await settle(page);

  await mkdir(dirname(path), { recursive: true });
  await page.screenshot({
    path,
    fullPage: true,
  });
}

async function main() {
  const [url, output = "docs/screenshots/screenshot.png", width = "1440", height = "900"] =
    process.argv.slice(2);

  if (!url) {
    console.error("Usage: screenshot <url> [output] [width] [height]");
    process.exit(1);
  }

  // Keep the CLI-only dependency out of module analysis so tests can load the
  // exported capture stylesheet.
  const puppeteerPackage = "puppeteer-core";
  const { default: puppeteer } = await import(puppeteerPackage);

  const target = await resolveTarget(url);
  const { dir, name } = parse(output);
  const extension = extname(output) || ".png";

  for (const theme of ["light", "dark"]) {
    const path = join(dir, `${name}-${theme}${extension}`);
    const browser = await puppeteer.launch({
      executablePath: process.env.CHROME_PATH,
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--hide-scrollbars",
        "--disable-local-storage",
      ],
    });

    try {
      const page = await browser.newPage();

      await page.setViewport({
        width: Number(width),
        height: Number(height),
        deviceScaleFactor: 1,
      });

      await page.emulateMediaFeatures([
        { name: "prefers-color-scheme", value: theme },
        { name: "prefers-reduced-motion", value: "reduce" },
      ]);

      await captureTheme(page, target, path, theme);

      console.log(`Screenshot saved: ${path}`);
    } finally {
      await browser.close();
    }
  }
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  await main();
}
