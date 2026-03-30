import {
  layoutNextLine,
  prepareWithSegments,
  type LayoutCursor,
  type PreparedTextWithSegments,
} from "@chenglou/pretext";

export interface SidebarPongField {
  width: number;
  height: number;
}

export interface SidebarPongState {
  ball: {
    x: number;
    y: number;
    radius: number;
    vx: number;
    vy: number;
  };
  paddles: {
    aiX: number;
    playerX: number;
    width: number;
    height: number;
    inset: number;
  };
}

export interface SidebarPongSnapshot extends SidebarPongState {
  field: SidebarPongField;
}

export interface SidebarPongRect {
  kind: "rect";
  key: "ai-paddle" | "player-paddle";
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SidebarPongCircle {
  kind: "circle";
  key: "ball";
  x: number;
  y: number;
  radius: number;
}

export type SidebarPongObstacle = SidebarPongRect | SidebarPongCircle;

export interface SidebarPongLine {
  x: number;
  y: number;
  width: number;
  text: string;
}

interface Interval {
  left: number;
  right: number;
}

const MIN_SLOT_WIDTH = 20;
const PADDLE_INSET = 12;
const PADDLE_HEIGHT = 10;
const PADDLE_WIDTH_FRACTION = 0.28;
const BALL_RADIUS = 7;
const PLAYER_PADDLE_SPEED = 320;
const AI_PADDLE_SPEED = 260;
const BALL_SPEED_X = 120;
const BALL_SPEED_Y = 210;
const SPIN_FACTOR = 0.38;
const CIRCLE_HORIZONTAL_PADDING = 5;
const CIRCLE_VERTICAL_PADDING = 2;
const RECT_HORIZONTAL_PADDING = 8;
const RECT_VERTICAL_PADDING = 2;

const preparedTextCache = new Map<string, PreparedTextWithSegments>();

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function moveTowards(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) {
    return target;
  }
  return current + Math.sign(target - current) * maxDelta;
}

function resolvePaddleWidth(fieldWidth: number): number {
  return clamp(fieldWidth * PADDLE_WIDTH_FRACTION, 54, 92);
}

function resolvePaddleCenter(fieldWidth: number, paddleWidth: number): number {
  return clamp((fieldWidth - paddleWidth) / 2, 0, Math.max(0, fieldWidth - paddleWidth));
}

function resolveAiTarget(ballX: number, paddleWidth: number, fieldWidth: number): number {
  return clamp(ballX - paddleWidth / 2, 0, Math.max(0, fieldWidth - paddleWidth));
}

function sameCursor(left: LayoutCursor, right: LayoutCursor): boolean {
  return left.segmentIndex === right.segmentIndex && left.graphemeIndex === right.graphemeIndex;
}

function circleIntervalForBand(
  obstacle: SidebarPongCircle,
  bandTop: number,
  bandBottom: number,
): Interval | null {
  const top = bandTop - CIRCLE_VERTICAL_PADDING;
  const bottom = bandBottom + CIRCLE_VERTICAL_PADDING;
  if (top >= obstacle.y + obstacle.radius || bottom <= obstacle.y - obstacle.radius) {
    return null;
  }

  const minDistanceY =
    obstacle.y >= top && obstacle.y <= bottom
      ? 0
      : obstacle.y < top
        ? top - obstacle.y
        : obstacle.y - bottom;
  if (minDistanceY >= obstacle.radius) {
    return null;
  }

  const maxDistanceX = Math.sqrt(obstacle.radius * obstacle.radius - minDistanceY * minDistanceY);
  return {
    left: obstacle.x - maxDistanceX - CIRCLE_HORIZONTAL_PADDING,
    right: obstacle.x + maxDistanceX + CIRCLE_HORIZONTAL_PADDING,
  };
}

function rectIntervalForBand(
  obstacle: SidebarPongRect,
  bandTop: number,
  bandBottom: number,
): Interval | null {
  if (
    bandBottom <= obstacle.y - RECT_VERTICAL_PADDING ||
    bandTop >= obstacle.y + obstacle.height + RECT_VERTICAL_PADDING
  ) {
    return null;
  }

  return {
    left: obstacle.x - RECT_HORIZONTAL_PADDING,
    right: obstacle.x + obstacle.width + RECT_HORIZONTAL_PADDING,
  };
}

export function carveTextLineSlots(base: Interval, blocked: readonly Interval[]): Interval[] {
  let slots: Interval[] = [base];

  for (const interval of blocked) {
    const next: Interval[] = [];
    for (const slot of slots) {
      if (interval.right <= slot.left || interval.left >= slot.right) {
        next.push(slot);
        continue;
      }
      if (interval.left > slot.left) {
        next.push({ left: slot.left, right: interval.left });
      }
      if (interval.right < slot.right) {
        next.push({ left: interval.right, right: slot.right });
      }
    }
    slots = next;
  }

  return slots.filter((slot) => slot.right - slot.left >= MIN_SLOT_WIDTH);
}

export function prepareSidebarPongText(text: string, font: string): PreparedTextWithSegments {
  const cacheKey = `${font}::${text}`;
  const cached = preparedTextCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const prepared = prepareWithSegments(text, font);
  preparedTextCache.set(cacheKey, prepared);
  return prepared;
}

export function createSidebarPongState(field: SidebarPongField): SidebarPongState {
  const paddleWidth = resolvePaddleWidth(field.width);
  const centeredPaddleX = resolvePaddleCenter(field.width, paddleWidth);

  return {
    ball: {
      x: field.width / 2,
      y: field.height / 2,
      radius: BALL_RADIUS,
      vx: BALL_SPEED_X,
      vy: BALL_SPEED_Y,
    },
    paddles: {
      aiX: centeredPaddleX,
      playerX: centeredPaddleX,
      width: paddleWidth,
      height: PADDLE_HEIGHT,
      inset: PADDLE_INSET,
    },
  };
}

function resetBall(
  field: SidebarPongField,
  direction: "up" | "down",
  state: SidebarPongState,
): SidebarPongState {
  return {
    ...state,
    ball: {
      ...state.ball,
      x: field.width / 2,
      y: field.height / 2,
      vx: direction === "up" ? -BALL_SPEED_X : BALL_SPEED_X,
      vy: direction === "up" ? -BALL_SPEED_Y : BALL_SPEED_Y,
    },
  };
}

export function stepSidebarPong(
  previous: SidebarPongState,
  field: SidebarPongField,
  input: {
    dtSeconds: number;
    playerTargetX: number | null;
  },
): SidebarPongState {
  if (field.width <= 0 || field.height <= 0) {
    return previous;
  }

  const dtSeconds = clamp(input.dtSeconds, 1 / 240, 1 / 20);
  const paddleWidth = resolvePaddleWidth(field.width);
  const maxPaddleX = Math.max(0, field.width - paddleWidth);
  const aiTargetX = resolveAiTarget(previous.ball.x, paddleWidth, field.width);
  const playerTargetX =
    input.playerTargetX === null
      ? resolvePaddleCenter(field.width, paddleWidth)
      : clamp(input.playerTargetX - paddleWidth / 2, 0, maxPaddleX);

  const aiX = clamp(
    moveTowards(previous.paddles.aiX, aiTargetX, AI_PADDLE_SPEED * dtSeconds),
    0,
    maxPaddleX,
  );
  const playerX = clamp(
    moveTowards(previous.paddles.playerX, playerTargetX, PLAYER_PADDLE_SPEED * dtSeconds),
    0,
    maxPaddleX,
  );

  let nextX = previous.ball.x + previous.ball.vx * dtSeconds;
  let nextY = previous.ball.y + previous.ball.vy * dtSeconds;
  let nextVx = previous.ball.vx;
  let nextVy = previous.ball.vy;

  if (nextX - previous.ball.radius <= 0) {
    nextX = previous.ball.radius;
    nextVx = Math.abs(nextVx);
  } else if (nextX + previous.ball.radius >= field.width) {
    nextX = field.width - previous.ball.radius;
    nextVx = -Math.abs(nextVx);
  }

  const topPaddleY = PADDLE_INSET;
  const bottomPaddleY = Math.max(topPaddleY + 32, field.height - PADDLE_INSET - PADDLE_HEIGHT);

  const intersectsPaddle = (paddleX: number) =>
    nextX + previous.ball.radius >= paddleX &&
    nextX - previous.ball.radius <= paddleX + paddleWidth;

  const wasMovingUp = previous.ball.vy < 0;
  const wasMovingDown = previous.ball.vy > 0;

  if (
    wasMovingUp &&
    nextY - previous.ball.radius <= topPaddleY + PADDLE_HEIGHT &&
    previous.ball.y - previous.ball.radius >= topPaddleY + PADDLE_HEIGHT &&
    intersectsPaddle(aiX)
  ) {
    nextY = topPaddleY + PADDLE_HEIGHT + previous.ball.radius;
    nextVy = Math.abs(nextVy);
    nextVx = clamp(nextVx + (nextX - (aiX + paddleWidth / 2)) * SPIN_FACTOR, -220, 220);
  }

  if (
    wasMovingDown &&
    nextY + previous.ball.radius >= bottomPaddleY &&
    previous.ball.y + previous.ball.radius <= bottomPaddleY &&
    intersectsPaddle(playerX)
  ) {
    nextY = bottomPaddleY - previous.ball.radius;
    nextVy = -Math.abs(nextVy);
    nextVx = clamp(nextVx + (nextX - (playerX + paddleWidth / 2)) * SPIN_FACTOR, -220, 220);
  }

  const nextState: SidebarPongState = {
    ball: {
      ...previous.ball,
      x: nextX,
      y: nextY,
      vx: nextVx,
      vy: nextVy,
    },
    paddles: {
      aiX,
      playerX,
      width: paddleWidth,
      height: PADDLE_HEIGHT,
      inset: PADDLE_INSET,
    },
  };

  if (nextY + previous.ball.radius >= field.height) {
    return resetBall(field, "up", nextState);
  }
  if (nextY - previous.ball.radius <= 0) {
    return resetBall(field, "down", nextState);
  }

  return nextState;
}

export function createSidebarPongSnapshot(
  state: SidebarPongState,
  field: SidebarPongField,
): SidebarPongSnapshot {
  return {
    ...state,
    field,
  };
}

export function getSidebarPongObstacles(
  snapshot: SidebarPongSnapshot,
): readonly SidebarPongObstacle[] {
  const topPaddleY = snapshot.paddles.inset;
  const bottomPaddleY = Math.max(
    topPaddleY + 32,
    snapshot.field.height - snapshot.paddles.inset - snapshot.paddles.height,
  );

  return [
    {
      kind: "rect",
      key: "ai-paddle",
      x: snapshot.paddles.aiX,
      y: topPaddleY,
      width: snapshot.paddles.width,
      height: snapshot.paddles.height,
    },
    {
      kind: "circle",
      key: "ball",
      x: snapshot.ball.x,
      y: snapshot.ball.y,
      radius: snapshot.ball.radius,
    },
    {
      kind: "rect",
      key: "player-paddle",
      x: snapshot.paddles.playerX,
      y: bottomPaddleY,
      width: snapshot.paddles.width,
      height: snapshot.paddles.height,
    },
  ];
}

export function projectSidebarPongObstacleToLocal(
  obstacle: SidebarPongObstacle,
  sourceRect: Pick<DOMRectReadOnly, "left" | "top">,
  targetRect: Pick<DOMRectReadOnly, "left" | "right" | "top" | "bottom">,
): SidebarPongObstacle | null {
  switch (obstacle.kind) {
    case "circle": {
      const x = sourceRect.left + obstacle.x;
      const y = sourceRect.top + obstacle.y;
      const left = x - obstacle.radius - CIRCLE_HORIZONTAL_PADDING;
      const right = x + obstacle.radius + CIRCLE_HORIZONTAL_PADDING;
      const top = y - obstacle.radius - CIRCLE_VERTICAL_PADDING;
      const bottom = y + obstacle.radius + CIRCLE_VERTICAL_PADDING;
      if (
        right < targetRect.left ||
        left > targetRect.right ||
        bottom < targetRect.top ||
        top > targetRect.bottom
      ) {
        return null;
      }
      return {
        ...obstacle,
        x: x - targetRect.left,
        y: y - targetRect.top,
      };
    }
    case "rect": {
      const x = sourceRect.left + obstacle.x;
      const y = sourceRect.top + obstacle.y;
      const left = x - RECT_HORIZONTAL_PADDING;
      const right = x + obstacle.width + RECT_HORIZONTAL_PADDING;
      const top = y - RECT_VERTICAL_PADDING;
      const bottom = y + obstacle.height + RECT_VERTICAL_PADDING;
      if (
        right < targetRect.left ||
        left > targetRect.right ||
        bottom < targetRect.top ||
        top > targetRect.bottom
      ) {
        return null;
      }
      return {
        ...obstacle,
        x: x - targetRect.left,
        y: y - targetRect.top,
      };
    }
  }
}

export function layoutSidebarPongText(input: {
  prepared: PreparedTextWithSegments;
  width: number;
  lineHeight: number;
  obstacles: readonly SidebarPongObstacle[];
}): {
  height: number;
  lines: SidebarPongLine[];
} {
  if (input.width <= 0) {
    return {
      height: input.lineHeight,
      lines: [],
    };
  }

  let cursor: LayoutCursor = { graphemeIndex: 0, segmentIndex: 0 };
  let lineTop = 0;
  let exhausted = false;
  const lines: SidebarPongLine[] = [];

  while (!exhausted) {
    const bandTop = lineTop;
    const bandBottom = bandTop + input.lineHeight;
    const blocked: Interval[] = [];

    for (const obstacle of input.obstacles) {
      const interval =
        obstacle.kind === "circle"
          ? circleIntervalForBand(obstacle, bandTop, bandBottom)
          : rectIntervalForBand(obstacle, bandTop, bandBottom);
      if (interval) {
        blocked.push(interval);
      }
    }

    const slots = carveTextLineSlots({ left: 0, right: input.width }, blocked);
    const orderedSlots =
      slots.length === 0
        ? [{ left: 0, right: input.width }]
        : slots.toSorted((a, b) => a.left - b.left);

    let placedLineOnBand = false;

    for (const slot of orderedSlots) {
      const slotWidth = slot.right - slot.left;
      if (slotWidth < MIN_SLOT_WIDTH) {
        continue;
      }

      const previousCursor = cursor;
      const line = layoutNextLine(input.prepared, cursor, slotWidth);
      if (line === null) {
        exhausted = true;
        break;
      }

      if (sameCursor(previousCursor, line.end)) {
        exhausted = true;
        break;
      }

      lines.push({
        x: Math.round(slot.left),
        y: Math.round(lineTop),
        width: line.width,
        text: line.text,
      });
      cursor = line.end;
      placedLineOnBand = true;
    }

    if (exhausted) {
      break;
    }

    lineTop += input.lineHeight;

    if (!placedLineOnBand) {
      // The line band is fully blocked, so we skip down a row.
      continue;
    }
  }

  return {
    height: Math.max(input.lineHeight, lineTop || input.lineHeight),
    lines,
  };
}
