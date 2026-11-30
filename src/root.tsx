import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts } from "react-router";
import { ThemeProvider } from "./features/theme/ThemeContext";
import { themeInitializationScript } from "./features/theme/theme-script";
import "./styles/global.css";
import "./styles/layout.css";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content="Portfolio" />
        <meta name="theme-color" content="#17243e" />
        <title>Portfolio</title>
        <script
          dangerouslySetInnerHTML={{ __html: themeInitializationScript }}
        />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <Outlet />
    </ThemeProvider>
  );
}
