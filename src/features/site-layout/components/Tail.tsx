import { useLayoutEffect, useRef, useState } from "react";
import dayBuildings from "../../../assets/city/pixel-skyline-day-tail-buildings.svg?url";
import dayLights from "../../../assets/city/pixel-skyline-day-tail-lights.svg?url";
import nightBuildings from "../../../assets/city/pixel-skyline-night-tail-buildings.svg?url";
import nightLights from "../../../assets/city/pixel-skyline-night-tail-lights.svg?url";
import { useTheme } from "../../theme/useTheme";
import {
  deterministicOffset,
  tailRowCount,
  TAIL_SOURCE_WIDTH,
} from "./tail-core";

export const Tail = ({ offset }: { offset: number }) => {
  const { resolvedTheme } = useTheme();
  const buildings = resolvedTheme === "light" ? dayBuildings : nightBuildings;
  const lights = resolvedTheme === "light" ? dayLights : nightLights;

  return (
    <svg
      className="site-tail__row"
      viewBox="0 480 960 50"
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      style={{ overflow: "hidden" }}
    >
      <image
        href={buildings}
        x="0"
        y="480"
        width="960"
        height="50"
        preserveAspectRatio="none"
      />
      <image
        href={lights}
        x={offset}
        y="480"
        width="960"
        height="50"
        preserveAspectRatio="none"
      />
      <image
        href={lights}
        x={offset - TAIL_SOURCE_WIDTH}
        y="480"
        width="960"
        height="50"
        preserveAspectRatio="none"
      />
    </svg>
  );
};

export const TailBackground = () => {
  const host = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(1);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) {
      return;
    }

    const measure = () => {
      const row = element.querySelector("svg");
      setRows(
        tailRowCount(
          element.getBoundingClientRect().height,
          row?.getBoundingClientRect().height ?? 0,
        ),
      );
    };
    measure();

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div ref={host} className="site-tail" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <Tail key={index} offset={deterministicOffset(index)} />
      ))}
    </div>
  );
};
