import { lookup } from "node:dns/promises";
import { mkdir } from "node:fs/promises";
import { dirname, extname, join, parse, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const CAPTURE_CSS = `
// Freeze transient visual state without changing the served app styles.
*,
*::before,
*::after {
  animation: none !important;
  transition: none !important;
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

class ImageLoadError extends Error {
  constructor(urls) {
    super(
      `Screenshot image(s) did not load:\n${urls.map((url) => `- ${url}`).join("\n")}`,
    );
    this.name = "ImageLoadError";
    this.urls = urls;
  }
}

export async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  const missing = await page.evaluate(async () => {
    const timeoutMs = 10_000;
    const intervalMs = 100;
    const pendingImages = () =>
      Array.from(document.images)
        .map((img) => ({ img, src: img.currentSrc || img.src }))
        .filter(
          ({ img, src }) =>
            src && !(img.complete && img.naturalWidth > 0),
        );

    const deadline = Date.now() + timeoutMs;
    let pending = pendingImages();
    while (pending.length > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      pending = pendingImages();
    }
    return pending.map(({ src }) => src);
  });

  if (missing.length > 0) {
    throw new ImageLoadError(missing);
  }

  // Let ResizeObserver and the reflow it triggers land before capture.
  await page.evaluate(
    () =>
      new Promise((done) => {
        requestAnimationFrame(() => requestAnimationFrame(done));
      }),
  );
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

async function captureThemeWithRetry(page, target, path, theme) {
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await captureTheme(page, target, path, theme);
      return;
    } catch (error) {
      if (!(error instanceof ImageLoadError) || attempt === maxAttempts) {
        throw error;
      }
      // Only image wait failures retry, from a fresh navigation.
    }
  }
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

      await captureThemeWithRetry(page, target, path, theme);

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
