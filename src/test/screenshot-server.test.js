import { execFileSync } from "node:child_process";
import { expect, it } from "vite-plus/test";

const dryRun = (target) =>
  execFileSync("make", ["-n", target], { encoding: "utf8" });

it("removes any named server before rebuilding and starting it", () => {
  const commands = dryRun("screenshot-server-start");

  expect(commands).not.toMatch(/\.Config\.Labels/);
  expect(commands.indexOf("docker rm -f")).toBeLessThan(
    commands.indexOf("vp run build"),
  );
  expect(commands.indexOf("vp run build")).toBeLessThan(
    commands.indexOf("docker run -d"),
  );
  expect(commands).toContain("-p 5199:80");
  expect(commands).toContain("/dist/client:/usr/share/nginx/html:ro");
  expect(commands).toContain("http://localhost:5199/");
  expect(commands).toContain("--retry-all-errors");
});

it("stops the named server only after a successful capture", () => {
  const commands = dryRun("ready-docs");

  expect(commands.indexOf("screenshot-server-start")).toBeLessThan(
    commands.indexOf("screenshot-puppeteer"),
  );
  expect(commands.indexOf("screenshot-puppeteer")).toBeLessThan(
    commands.indexOf("screenshot-server-stop"),
  );
  expect(dryRun("screenshot-server-stop")).toContain(
    "docker rm -f local_screenshot-server",
  );
});

it("keeps the screenshot client pointed at the static server", () => {
  expect(dryRun("screenshot-puppeteer")).toContain(
    "http://host.docker.internal:5199",
  );
});
