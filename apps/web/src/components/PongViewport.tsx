import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "~/lib/utils";
import {
  createSidebarPongSnapshot,
  createSidebarPongState,
  getSidebarPongObstacles,
  stepSidebarPong,
  type SidebarPongField,
  type SidebarPongObstacle,
  type SidebarPongSnapshot,
} from "./sidebar/sidebarPong";

interface PongViewportContextValue {
  enabled: boolean;
  getViewportRect: () => DOMRect | null;
  obstacles: readonly SidebarPongObstacle[];
}

const EMPTY_FIELD: SidebarPongField = { width: 0, height: 0 };
const EMPTY_SNAPSHOT: SidebarPongSnapshot = createSidebarPongSnapshot(
  createSidebarPongState({ height: 320, width: 224 }),
  EMPTY_FIELD,
);
const EMPTY_CONTEXT: PongViewportContextValue = {
  enabled: false,
  getViewportRect: () => null,
  obstacles: [],
};

const PongViewportContext = createContext<PongViewportContextValue>(EMPTY_CONTEXT);

function PongViewportOverlay({ snapshot }: { snapshot: SidebarPongSnapshot }) {
  if (snapshot.field.width <= 0 || snapshot.field.height <= 0) {
    return null;
  }

  const [aiPaddle, ball, playerPaddle] = getSidebarPongObstacles(snapshot);
  if (!aiPaddle || !ball || !playerPaddle) {
    return null;
  }

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border/25 [mask-image:linear-gradient(to_bottom,transparent,white_16%,white_84%,transparent)]" />
      {aiPaddle.kind === "rect" ? (
        <div
          className="absolute rounded-full border border-sky-300/45 bg-sky-400/14 shadow-[0_0_20px_rgba(56,189,248,0.12)]"
          style={{
            height: aiPaddle.height,
            transform: `translate(${aiPaddle.x}px, ${aiPaddle.y}px)`,
            width: aiPaddle.width,
          }}
        />
      ) : null}
      {playerPaddle.kind === "rect" ? (
        <div
          className="absolute rounded-full border border-violet-300/45 bg-violet-400/16 shadow-[0_0_22px_rgba(167,139,250,0.14)]"
          style={{
            height: playerPaddle.height,
            transform: `translate(${playerPaddle.x}px, ${playerPaddle.y}px)`,
            width: playerPaddle.width,
          }}
        />
      ) : null}
      {ball.kind === "circle" ? (
        <div
          className="absolute rounded-full border border-amber-300/55 bg-amber-300/28 shadow-[0_0_26px_rgba(252,211,77,0.24)]"
          style={{
            height: ball.radius * 2,
            transform: `translate(${ball.x - ball.radius}px, ${ball.y - ball.radius}px)`,
            width: ball.radius * 2,
          }}
        />
      ) : null}
    </div>
  );
}

export function PongViewport({
  children,
  className,
  enabled = true,
}: {
  children: ReactNode;
  className?: string;
  enabled?: boolean;
}) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const playerTargetXRef = useRef<number | null>(null);
  const [field, setField] = useState<SidebarPongField>(EMPTY_FIELD);
  const [snapshot, setSnapshot] = useState<SidebarPongSnapshot>(EMPTY_SNAPSHOT);
  const getViewportRect = useCallback(
    () => wrapperRef.current?.getBoundingClientRect() ?? null,
    [],
  );

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }

    const updateField = () => {
      const nextField = {
        height: wrapper.clientHeight,
        width: wrapper.clientWidth,
      };
      setField((current) =>
        current.width === nextField.width && current.height === nextField.height
          ? current
          : nextField,
      );
    };

    updateField();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateField);
      return () => {
        window.removeEventListener("resize", updateField);
      };
    }

    const observer = new ResizeObserver(updateField);
    observer.observe(wrapper);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!enabled || field.width <= 0 || field.height <= 0) {
      setSnapshot(EMPTY_SNAPSHOT);
      return;
    }

    let frameId = 0;
    let lastFrameTime = performance.now();

    setSnapshot(createSidebarPongSnapshot(createSidebarPongState(field), field));

    const tick = (now: number) => {
      const dtSeconds = (now - lastFrameTime) / 1000;
      lastFrameTime = now;
      setSnapshot((current) =>
        createSidebarPongSnapshot(
          stepSidebarPong(current, field, {
            dtSeconds,
            playerTargetX: playerTargetXRef.current,
          }),
          field,
        ),
      );
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [enabled, field]);

  const handlePointerMoveCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled) {
      return;
    }
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    const rect = wrapper.getBoundingClientRect();
    playerTargetXRef.current = event.clientX - rect.left;
  };

  const handlePointerLeaveCapture = () => {
    playerTargetXRef.current = null;
  };

  const contextValue = useMemo<PongViewportContextValue>(
    () => ({
      enabled,
      getViewportRect,
      obstacles: enabled ? getSidebarPongObstacles(snapshot) : [],
    }),
    [enabled, getViewportRect, snapshot],
  );

  return (
    <PongViewportContext.Provider value={contextValue}>
      <div
        ref={wrapperRef}
        className={cn("relative flex min-h-0 flex-1 flex-col", className)}
        onPointerLeave={handlePointerLeaveCapture}
        onPointerMoveCapture={handlePointerMoveCapture}
      >
        {children}
        {enabled ? <PongViewportOverlay snapshot={snapshot} /> : null}
      </div>
    </PongViewportContext.Provider>
  );
}

export function usePongViewport(): PongViewportContextValue {
  return useContext(PongViewportContext);
}
