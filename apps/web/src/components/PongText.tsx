import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "~/lib/utils";
import { usePongViewport } from "./PongViewport";
import {
  layoutSidebarPongText,
  prepareSidebarPongText,
  projectSidebarPongObstacleToLocal,
} from "./sidebar/sidebarPong";

export function PongText({
  className,
  font,
  lineHeight,
  minHeight,
  text,
}: {
  className?: string | undefined;
  font: string;
  lineHeight: number;
  minHeight: number;
  text: string;
}) {
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const { enabled, getViewportRect, obstacles } = usePongViewport();
  const [width, setWidth] = useState(0);
  const [fontsReady, setFontsReady] = useState(() => {
    if (typeof document === "undefined" || document.fonts == null) {
      return true;
    }
    return document.fonts.status === "loaded";
  });

  useEffect(() => {
    if (typeof document === "undefined" || document.fonts == null || fontsReady) {
      return;
    }

    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) {
        setFontsReady(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [fontsReady]);

  useEffect(() => {
    const label = labelRef.current;
    if (!label) {
      return;
    }

    const updateWidth = () => {
      setWidth(label.clientWidth);
    };

    updateWidth();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateWidth);
      return () => {
        window.removeEventListener("resize", updateWidth);
      };
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(label);
    return () => {
      observer.disconnect();
    };
  }, []);

  const projection = useMemo(() => {
    if (!fontsReady || width <= 0) {
      return null;
    }

    const label = labelRef.current;
    if (!label) {
      return null;
    }

    const viewportRect = getViewportRect();
    if (!viewportRect) {
      return null;
    }

    const rect = label.getBoundingClientRect();
    const localObstacles = enabled
      ? obstacles
          .map((obstacle) => projectSidebarPongObstacleToLocal(obstacle, viewportRect, rect))
          .filter((obstacle) => obstacle !== null)
      : [];

    const prepared = prepareSidebarPongText(text, font);
    return layoutSidebarPongText({
      lineHeight,
      obstacles: localObstacles,
      prepared,
      width,
    });
  }, [enabled, font, fontsReady, getViewportRect, lineHeight, obstacles, text, width]);

  if (projection === null) {
    return (
      <span
        ref={labelRef}
        className={cn("block min-w-0 break-words whitespace-pre-wrap", className)}
        style={{
          font,
          lineHeight: `${lineHeight}px`,
          minHeight,
        }}
      >
        {text}
      </span>
    );
  }

  return (
    <span
      ref={labelRef}
      className={cn("relative block min-w-0", className)}
      style={{
        font,
        height: Math.max(minHeight, projection.height),
        lineHeight: `${lineHeight}px`,
        minHeight,
      }}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden className="pointer-events-none absolute inset-0 block select-none">
        {projection.lines.map((line) => (
          <span
            key={`${line.x}-${line.y}-${line.text}`}
            className="absolute block whitespace-pre text-current"
            style={{
              left: line.x,
              top: line.y,
            }}
          >
            {line.text}
          </span>
        ))}
      </span>
    </span>
  );
}
