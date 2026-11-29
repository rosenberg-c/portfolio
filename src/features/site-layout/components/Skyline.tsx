import { useLayoutEffect, useRef } from "react";
import day from "../../../assets/city/pixel-skyline-day.svg?raw";
import night from "../../../assets/city/pixel-skyline-night.svg?raw";
import { useTheme } from "../../theme/useTheme";

export const Skyline = () => {
  const { resolvedTheme } = useTheme();
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const svg = host.current?.querySelector("svg");
    const clouds = svg?.querySelector<SVGGElement>(
      resolvedTheme === "light" ? "#g90" : "#g89",
    );
    if (!clouds || !svg) {
      return;
    }

    // A replayed effect can still see the previous pass's track. Restore the
    // exported group's painter order before reinstalling it.
    const previous = svg.querySelector<SVGGElement>(
      ".site-skyline__cloud-track",
    );
    if (previous?.contains(clouds)) {
      previous.replaceWith(clouds);
    } else {
      previous?.remove();
    }

    const track = document.createElementNS("http://www.w3.org/2000/svg", "g");
    track.classList.add("site-skyline__cloud-track");
    clouds.before(track);
    track.append(clouds);
    for (const x of [-960, 960]) {
      const copy = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "use",
      );
      copy.setAttribute("href", `#${clouds.id}`);
      copy.setAttribute("x", String(x));
      track.append(copy);
    }

    return () => {
      if (clouds.parentNode === track) {
        track.replaceWith(clouds);
      } else {
        track.remove();
      }
    };
  }, [resolvedTheme]);

  return (
    <div
      ref={host}
      className="site-skyline"
      aria-hidden="true"
      dangerouslySetInnerHTML={{
        __html: resolvedTheme === "light" ? day : night,
      }}
    />
  );
};
