import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  chmodSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vite-plus/test";

const ROOT = process.cwd();
const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

const writeFake = (dir, name, body) => {
  const file = join(dir, name);
  writeFileSync(file, body);
  chmodSync(file, 0o755);
  return file;
};

const makeBin = (overrides = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "screenshot-bin-"));
  tempDirs.push(dir);
  const dockerLog = join(dir, "docker.log");
  const vpLog = join(dir, "vp.log");
  const curlLog = join(dir, "curl.log");
  const stateFile = join(dir, "docker-state");
  const pidFile = join(dir, "script.pid");
  writeFileSync(dockerLog, "");
  writeFileSync(vpLog, "");
  writeFileSync(curlLog, "");

  const owner = overrides.owner ?? ROOT;
  const dockerState = overrides.dockerState ?? "absent";
  const dockerLabel = overrides.dockerLabel ?? owner;
  const dockerNameLabel = overrides.dockerNameLabel ?? dockerLabel;
  const dockerId = overrides.dockerId ?? "existing-id";
  const dockerRunRc = overrides.dockerRunRc ?? 0;
  const dockerRunId = overrides.dockerRunId ?? "run-id";
  const dockerRunState = overrides.dockerRunState ?? null;
  const dockerRunSignal = overrides.dockerRunSignal ?? null;
  const dockerRmRc = overrides.dockerRmRc ?? 0;
  const vpRc = overrides.vpRc ?? 0;
  const curlRc = overrides.curlRc ?? 0;
  writeFileSync(stateFile, dockerState);

  writeFake(
    dir,
    "docker",
    `#!/usr/bin/env bash
echo "$*" >> "${dockerLog}"
case "$1" in
  inspect)
    state="$(cat "${stateFile}")"
    if printf '%s' "$*" | grep -q '\\.Id'; then
      if [ "$state" = "absent" ]; then echo "Error: No such object: $2" >&2; exit 1; fi
      if [ "$state" = "daemon" ]; then echo "Cannot connect to Docker daemon" >&2; exit 1; fi
      echo "${dockerId}"
      exit 0
    fi
    if [ "$state" = "absent" ]; then echo "Error: No such object: $4" >&2; exit 1; fi
    if [ "$state" = "daemon" ]; then echo "Cannot connect to Docker daemon" >&2; exit 1; fi
    if [ "$4" = "${dockerId}" ]; then echo "${dockerLabel}"; else echo "${dockerNameLabel}"; fi
    exit 0
    ;;
  run)
    if [ -n "${dockerRunState}" ]; then printf '%s' "${dockerRunState}" > "${stateFile}"; fi
    if [ -n "${dockerRunSignal}" ] && [ -s "${pidFile}" ]; then
      echo "signal:${dockerRunSignal}" >> "${dockerLog}"
      kill -"${dockerRunSignal}" "$(cat "${pidFile}")" 2>/dev/null || true
      sleep 0.1
    fi
    if [ "${dockerRunRc}" != "0" ]; then echo "run failed" >&2; exit "${dockerRunRc}"; fi
    echo "${dockerRunId}"
    exit 0
    ;;
  rm)
    echo "rm:$*" >> "${dockerLog}"
    exit "${dockerRmRc}"
    ;;
esac
exit 0
`,
  );

  writeFake(
    dir,
    "vp",
    `#!/usr/bin/env bash
echo "$*" >> "${vpLog}"
echo "$PPID" > "${pidFile}"
exit "${vpRc}"
`,
  );

  writeFake(
    dir,
    "curl",
    `#!/usr/bin/env bash
echo "$*" >> "${curlLog}"
exit "${curlRc}"
`,
  );

  return { dir, dockerLog, vpLog, curlLog };
};

const runScript = (script, env) => {
  const result = spawnSync(join(ROOT, script), [], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  return result;
};

const labelChecks = (dockerCalls) =>
  dockerCalls.split("\n").filter((line) => line.includes(".Config.Labels"));

it("starts successfully when no stale container exists", () => {
  const bin = makeBin({ dockerState: "absent", curlRc: 0 });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).toContain("run -d");
});

it("recovers a stale owned container by id", () => {
  const bin = makeBin({
    dockerState: "present",
    dockerLabel: ROOT,
    dockerId: "stale-id",
    curlRc: 0,
  });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).toContain("rm -f stale-id");
});

it("binds the start ownership check to the captured id", () => {
  const bin = makeBin({
    dockerState: "present",
    dockerLabel: ROOT,
    dockerNameLabel: "/some/other/worktree",
    dockerId: "captured-id",
    curlRc: 0,
  });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(labelChecks(dockerCalls)).toHaveLength(1);
  expect(labelChecks(dockerCalls)[0]).toContain("captured-id");
  expect(labelChecks(dockerCalls)[0]).not.toContain("test-server");
  expect(dockerCalls).toContain("rm -f captured-id");
});

it("refuses to touch a foreign container", () => {
  const bin = makeBin({
    dockerState: "present",
    dockerLabel: "/some/other/worktree",
    dockerId: "foreign-id",
  });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).not.toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).not.toContain("run -d");
});

it("does not mistake docker daemon errors for absence", () => {
  const bin = makeBin({ dockerState: "daemon" });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).not.toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).not.toContain("run -d");
});

it("removes the container by id on health failure", () => {
  const bin = makeBin({
    dockerState: "absent",
    dockerRunId: "new-id",
    curlRc: 1,
  });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).not.toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).toContain("rm -f new-id");
});

it("cleans a container created before a signal during docker run", () => {
  const bin = makeBin({
    dockerState: "absent",
    dockerRunState: "present",
    dockerRunSignal: "TERM",
    dockerId: "partial-id",
    dockerLabel: ROOT,
    dockerRmRc: 1,
    curlRc: 0,
  });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(143);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  const signalIndex = dockerCalls.indexOf("signal:TERM");
  expect(signalIndex).toBeGreaterThan(-1);
  const afterSignal = dockerCalls.slice(signalIndex);
  expect(labelChecks(afterSignal)).toHaveLength(1);
  expect(labelChecks(afterSignal)[0]).toContain("partial-id");
  expect(labelChecks(afterSignal)[0]).not.toContain("test-server");
  expect(afterSignal).toContain("rm -f partial-id");
  expect(afterSignal).not.toContain("rm -f run-id");
});

it("does not remove a foreign container during signal cleanup", () => {
  const bin = makeBin({
    dockerState: "absent",
    dockerRunState: "present",
    dockerRunSignal: "INT",
    dockerId: "foreign-id",
    dockerLabel: "/some/other/worktree",
  });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(130);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(labelChecks(dockerCalls)).toHaveLength(1);
  expect(labelChecks(dockerCalls)[0]).toContain("foreign-id");
  expect(labelChecks(dockerCalls)[0]).not.toContain("test-server");
  expect(dockerCalls).not.toContain("rm -f");
});

it("propagates build failure", () => {
  const bin = makeBin({ vpRc: 2 });
  const result = runScript("scripts/screenshot-server-start.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(2);
});

it("stops idempotently when absent", () => {
  const bin = makeBin({ dockerState: "absent" });
  const result = runScript("scripts/screenshot-server-stop.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).not.toContain("rm -f");
});

it("refuses to stop a foreign container", () => {
  const bin = makeBin({
    dockerState: "present",
    dockerLabel: "/some/other/worktree",
    dockerId: "foreign-id",
  });
  const result = runScript("scripts/screenshot-server-stop.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(1);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).not.toContain("rm -f");
});

it("removes an owned container by id", () => {
  const bin = makeBin({
    dockerState: "present",
    dockerLabel: ROOT,
    dockerId: "owned-id",
  });
  const result = runScript("scripts/screenshot-server-stop.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(dockerCalls).toContain("rm -f owned-id");
});

it("binds the stop ownership check to the captured id", () => {
  const bin = makeBin({
    dockerState: "present",
    dockerLabel: ROOT,
    dockerNameLabel: "/some/other/worktree",
    dockerId: "captured-id",
  });
  const result = runScript("scripts/screenshot-server-stop.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).toBe(0);
  const dockerCalls = readFileSync(bin.dockerLog, "utf8");
  expect(labelChecks(dockerCalls)).toHaveLength(1);
  expect(labelChecks(dockerCalls)[0]).toContain("captured-id");
  expect(labelChecks(dockerCalls)[0]).not.toContain("test-server");
  expect(dockerCalls).toContain("rm -f captured-id");
});

it("does not mistake daemon errors for absence on stop", () => {
  const bin = makeBin({ dockerState: "daemon" });
  const result = runScript("scripts/screenshot-server-stop.sh", {
    PATH: `${bin.dir}:${process.env.PATH}`,
    SCREENSHOT_SERVER: "test-server",
  });
  expect(result.status).not.toBe(0);
});
