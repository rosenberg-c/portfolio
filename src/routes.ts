import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";
import { paths, routePath } from "./paths";

export default [
  layout("./features/site-layout/SiteLayout.tsx", [
    index("./pages/Home/Home.tsx"),
    route(routePath(paths.about), "./pages/About/About.tsx"),
    route(routePath(paths.projects), "./pages/Projects/Projects.tsx"),
    route(routePath(paths.contact), "./pages/Contact/Contact.tsx"),
    route(routePath(paths.zen), "./pages/Zen/Zen.tsx"),
    route("*", "./pages/NotFound/NotFound.tsx"),
  ]),
] satisfies RouteConfig;
