import { execFileSync, spawn } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  chmodSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vite-plus/test";

const runScreenshotDocs = ({
  startStatus = 0,
  screenshotStatus = 0,
  cleanupStatus = 0,
} = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "screenshot-docs-"));
  const log = join(dir, "make.log");
  const fakeMake = join(dir, "make");

  writeFileSync(
    fakeMake,
    `#!/usr/bin/env bash
echo "$1" >> "${log}"
case "$1" in
  screenshot-server-start) exit ${startStatus} ;;
  screenshot-puppeteer) exit ${screenshotStatus} ;;
  screenshot-server-stop) exit ${cleanupStatus} ;;
  *) exit 0 ;;
esac
`,
  );
  chmodSync(fakeMake, 0o755);

  let status = 0;
  try {
    execFileSync("scripts/screenshot-docs.sh", [], {
      env: { ...process.env, MAKE: fakeMake },
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    status = error.status ?? 1;
  }

  const calls = readFileSync(log, "utf8").trim().split("\n").filter(Boolean);

  rmSync(dir, { recursive: true, force: true });
  return { status, calls };
};

it("cleans up when server start fails", () => {
  const result = runScreenshotDocs({ startStatus: 7 });
  expect(result.status).toBe(7);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-server-stop",
  ]);
});

it("prefers the start status when cleanup also fails", () => {
  const result = runScreenshotDocs({ startStatus: 7, cleanupStatus: 9 });
  expect(result.status).toBe(7);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-server-stop",
  ]);
});

it("runs start, capture, and cleanup in order", () => {
  const result = runScreenshotDocs();
  expect(result.status).toBe(0);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-puppeteer",
    "screenshot-server-stop",
  ]);
});

it("propagates a screenshot failure after running cleanup", () => {
  const result = runScreenshotDocs({ screenshotStatus: 7 });
  expect(result.status).toBe(7);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-puppeteer",
    "screenshot-server-stop",
  ]);
});

it("propagates cleanup failure when earlier steps succeed", () => {
  const result = runScreenshotDocs({ cleanupStatus: 9 });
  expect(result.status).toBe(9);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-puppeteer",
    "screenshot-server-stop",
  ]);
});

it("prefers the screenshot status when both screenshot and cleanup fail", () => {
  const result = runScreenshotDocs({ screenshotStatus: 4, cleanupStatus: 6 });
  expect(result.status).toBe(4);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-puppeteer",
    "screenshot-server-stop",
  ]);
});

const runWithSignal = (signal, slowTarget) =>
  new Promise((resolve) => {
    const dir = mkdtempSync(join(tmpdir(), "screenshot-docs-signal-"));
    const log = join(dir, "make.log");
    const fakeMake = join(dir, "make");

    writeFileSync(
      fakeMake,
      `#!/usr/bin/env bash
echo "$1" >> "${log}"
case "$1" in
  ${slowTarget}) sleep 5 ;;
  *) exit 0 ;;
esac
`,
    );
    chmodSync(fakeMake, 0o755);

    const child = spawn("scripts/screenshot-docs.sh", [], {
      env: { ...process.env, MAKE: fakeMake },
      detached: true,
      stdio: "ignore",
    });

    setTimeout(() => {
      try {
        process.kill(-child.pid, signal);
      } catch {
        child.kill(signal);
      }
    }, 300);

    child.on("exit", (code, signalName) => {
      const calls = readFileSync(log, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean);
      rmSync(dir, { recursive: true, force: true });
      resolve({ code, signalName, calls });
    });
  });

it("cleans up on SIGINT during capture", async () => {
  const result = await runWithSignal("SIGINT", "screenshot-puppeteer");
  expect(result.code).toBe(130);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-puppeteer",
    "screenshot-server-stop",
  ]);
});

it("cleans up on SIGTERM during start", async () => {
  const result = await runWithSignal("SIGTERM", "screenshot-server-start");
  expect(result.code).toBe(143);
  expect(result.calls).toEqual([
    "screenshot-server-start",
    "screenshot-server-stop",
  ]);
});

it("keeps ready-docs under the single lifecycle script", () => {
  const commands = execFileSync("make", ["-n", "ready-docs"], {
    encoding: "utf8",
  });
  expect(commands).toContain("scripts/screenshot-docs.sh");
  expect(commands).not.toContain("screenshot-server-start\n");
  expect(commands).not.toContain("screenshot-server-stop\n");
});
