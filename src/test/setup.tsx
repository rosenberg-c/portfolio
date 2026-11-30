import { act, type ComponentType, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createRoutesStub } from "react-router";
import { afterEach } from "vite-plus/test";
import { SiteLayout } from "../features/site-layout/SiteLayout";
import { ThemeProvider } from "../features/theme/ThemeContext";
import { STORAGE_KEY, THEME_COLORS } from "../features/theme/theme-core";
import { paths, routePath } from "../paths";
import { About } from "../pages/About/About";
import { Contact } from "../pages/Contact/Contact";
import { Home } from "../pages/Home/Home";
import { NotFound } from "../pages/NotFound/NotFound";
import { Projects } from "../pages/Projects/Projects";
import Zen from "../pages/Zen/Zen";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const cleanup: Array<() => void> = [];

export function mount(ui: ReactNode, tag = "div"): HTMLElement {
  const host = document.createElement(tag);
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanup.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => root.render(ui));
  return host;
}

// The framework route config lives in src/routes.ts. Tests mirror its tree
// with createRoutesStub so layout, outlet, and history behavior stay real.
export const createAppStub = (Layout: ComponentType = SiteLayout) =>
  createRoutesStub([
    {
      id: "site-layout",
      Component: Layout,
      children: [
        { id: "home", index: true, Component: Home },
        {
          id: "about",
          path: routePath(paths.about),
          Component: About,
        },
        {
          id: "projects",
          path: routePath(paths.projects),
          Component: Projects,
        },
        {
          id: "contact",
          path: routePath(paths.contact),
          Component: Contact,
        },
        { id: "zen", path: routePath(paths.zen), Component: Zen },
        { id: "not-found", path: "*", Component: NotFound },
      ],
    },
  ]);

const AppStub = createAppStub();

export function renderApp(path = "/"): HTMLElement {
  return mount(
    <ThemeProvider>
      <AppStub initialEntries={[path]} />
    </ThemeProvider>,
  );
}

afterEach(() => {
  while (cleanup.length) {
    cleanup.pop()?.();
  }
  localStorage.removeItem(STORAGE_KEY);
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", THEME_COLORS.dark);
});
