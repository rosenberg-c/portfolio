export const paths = {
  home: "/",
  about: "/about",
  projects: "/projects",
  contact: "/contact",
  zen: "/zen",
} as const;

// Framework route patterns are relative to their parent, unlike the leading
// slashes used by links and location matching.
export const routePath = (path: string): string => path.replace(/^\//, "");
