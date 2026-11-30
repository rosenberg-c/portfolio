import { useLayoutEffect, useRef } from "react";
import {
  NavigationType,
  Outlet,
  useLocation,
  useMatch,
  useNavigationType,
} from "react-router";
import { paths } from "../../paths";
import { Skyline } from "./components/Skyline";
import { TailBackground } from "./components/Tail";
import { SiteFooter } from "./components/SiteFooter/SiteFooter";
import { SiteHeader } from "./components/SiteHeader/SiteHeader";

export const SiteLayout = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const isZen = useMatch(paths.zen) !== null;
  const shellRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const pane = scrollRef.current;
    if (!pane) {
      return;
    }
    const key = location.key;
    const capture = () => {
      positions.current.set(key, pane.scrollTop);
    };
    pane.addEventListener("scroll", capture);
    return () => {
      // Save the departing route synchronously: scroll events may not fire
      // before navigation resets scrollTop.
      capture();
      pane.removeEventListener("scroll", capture);
    };
  }, [location.key]);

  useLayoutEffect(() => {
    const pane = scrollRef.current;
    if (!pane) {
      return;
    }
    pane.scrollTop =
      navigationType === NavigationType.Pop
        ? (positions.current.get(location.key) ?? 0)
        : 0;
  }, [location.key, navigationType]);

  useLayoutEffect(() => {
    const header = headerRef.current;
    const shell = shellRef.current;
    if (!header || !shell) {
      return;
    }

    const updateDimensions = () => {
      shell.style.setProperty(
        "--site-header-height",
        `${header.getBoundingClientRect().height}px`,
      );
      shell.style.setProperty(
        "--skyline-width",
        `${shell.getBoundingClientRect().width}px`,
      );
    };
    updateDimensions();
    const observer = new ResizeObserver(updateDimensions);
    observer.observe(header);
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={shellRef} className="site-shell">
      <Skyline />
      <TailBackground />
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader headerRef={headerRef} />
      <div ref={scrollRef} className="site-scroll-pane">
        <main
          id="main-content"
          className="site-main"
          tabIndex={-1}
          aria-label={isZen ? "Zen" : undefined}
        >
          <div className="container">
            <Outlet />
          </div>
        </main>
        {!isZen && <SiteFooter />}
      </div>
    </div>
  );
};

export default SiteLayout;
