import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vite-plus/test";

const ROOT = process.cwd();
const TEMP_ROOT = realpathSync(tmpdir());
const tempDirs = [];
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>\n';
const missingExportError = (variant) =>
  `svgo-render: missing expected skyline export: src/assets/city/pixel-skyline-${variant}.svg`;
const runHint = "svgo-render: run inkscape-render before svgo-render";

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

const writeExecutable = (file, body) => {
  writeFileSync(file, body);
  chmodSync(file, 0o755);
};

const makeFixture = ({ skyline = false, exports = [] } = {}) => {
  const dir = mkdtempSync(join(TEMP_ROOT, "svgo-render-"));
  tempDirs.push(dir);
  mkdirSync(join(dir, ".svgo"), { recursive: true });
  mkdirSync(join(dir, ".inkscape"), { recursive: true });
  mkdirSync(join(dir, "assets", "city"), { recursive: true });
  mkdirSync(join(dir, "bin"), { recursive: true });
  mkdirSync(join(dir, "src", "assets", "city"), { recursive: true });

  copyFileSync(join(ROOT, ".svgo/render.sh"), join(dir, ".svgo/render.sh"));
  writeFileSync(join(dir, ".svgo/svgo.config.mjs"), "export default {};\n");
  writeFileSync(join(dir, ".svgo/skyline.config.mjs"), "export default {};\n");
  writeFileSync(join(dir, ".inkscape/skyline-tail.py"), "");
  writeFileSync(join(dir, "assets/other.svg"), svg);
  if (skyline) {
    writeFileSync(join(dir, "assets/city/pixel-skyline.svg"), svg);
  }
  for (const variant of exports) {
    writeFileSync(
      join(dir, `src/assets/city/pixel-skyline-${variant}.svg`),
      svg,
    );
  }

  const dockerLog = join(dir, "docker.log");
  const pythonLog = join(dir, "python.log");
  writeFileSync(dockerLog, "");
  writeFileSync(pythonLog, "");
  writeExecutable(
    join(dir, "bin/docker"),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "${dockerLog}"
if [ "$1" = run ]; then
  out="\${!#}"
  mkdir -p "$(dirname "$out")"
  printf '%s\\n' '${svg.trim()}' > "$out"
fi
`,
  );
  writeExecutable(
    join(dir, "bin/python3"),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "${pythonLog}"
`,
  );

  return { dir, bin: join(dir, "bin"), dockerLog, pythonLog };
};

const runRender = ({ dir, bin }) =>
  spawnSync("bash", [join(dir, ".svgo/render.sh")], {
    cwd: dir,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      SVGO_IMAGE: "fake-svgo",
    },
  });

it("succeeds without skyline postprocessing when the skyline source is absent", () => {
  const fixture = makeFixture();
  const result = runRender(fixture);
  expect(result.status).toBe(0);
  expect(readFileSync(fixture.dockerLog, "utf8")).toContain("assets/other.svg");
  expect(readFileSync(fixture.dockerLog, "utf8")).not.toContain(
    "pixel-skyline",
  );
  expect(readFileSync(fixture.pythonLog, "utf8")).toBe("");
});

it("fails when the day skyline export is missing", () => {
  const fixture = makeFixture({ skyline: true, exports: ["night"] });
  const result = runRender(fixture);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(missingExportError("day"));
  expect(result.stderr).toContain(runHint);
});

it("fails when the night skyline export is missing", () => {
  const fixture = makeFixture({ skyline: true, exports: ["day"] });
  const result = runRender(fixture);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(missingExportError("night"));
  expect(result.stderr).toContain(runHint);
});
