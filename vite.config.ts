import { reactRouter } from "@react-router/dev/vite";
import svgr from "vite-plugin-svgr";
import { defineConfig, lazyPlugins } from "vite-plus";

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: true,
  },
  test: {
    environment: "happy-dom",
  },
  fmt: {
    printWidth: 80,
    // Ignore all root entries, then allow src and its descendants.
    ignorePatterns: ["/*", "!/src/", "**/*.module.d.css.ts"],
  },
  lint: {
    ignorePatterns: ["/*", "!/src/"],
    plugins: ["react", "typescript", "oxc"],
    rules: {
      "react/rules-of-hooks": "error",
      "react/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],
      "vite-plus/prefer-vite-plus-imports": "error",
      curly: "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
  plugins: lazyPlugins(() => [
    // Vitest renders route stubs directly and does not load the framework
    // preamble the Vite plugin injects for browser builds.
    ...(process.env.VITEST ? [] : [reactRouter()]),
    svgr(),
  ]),
});
