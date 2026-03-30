import { describe, expect, it } from "vitest";
import {
  carveTextLineSlots,
  createSidebarPongState,
  projectSidebarPongObstacleToLocal,
  stepSidebarPong,
  type SidebarPongField,
  type SidebarPongState,
} from "./sidebarPong";

const FIELD: SidebarPongField = {
  width: 220,
  height: 320,
};

describe("carveTextLineSlots", () => {
  it("splits the line into two usable slots around a blocked interval", () => {
    expect(
      carveTextLineSlots({ left: 0, right: 180 }, [
        { left: 64, right: 112 },
        { left: 132, right: 148 },
      ]),
    ).toEqual([
      { left: 0, right: 64 },
      { left: 112, right: 132 },
      { left: 148, right: 180 },
    ]);
  });
});

describe("projectSidebarPongObstacleToLocal", () => {
  it("translates a viewport-local ball obstacle into label-local coordinates", () => {
    const local = projectSidebarPongObstacleToLocal(
      {
        kind: "circle",
        key: "ball",
        radius: 7,
        x: 96,
        y: 144,
      },
      {
        left: 100,
        top: 200,
      },
      {
        bottom: 380,
        left: 140,
        right: 280,
        top: 300,
      },
    );

    expect(local).toEqual({
      kind: "circle",
      key: "ball",
      radius: 7,
      x: 56,
      y: 44,
    });
  });
});

describe("stepSidebarPong", () => {
  it("reflects the ball when it hits the player paddle", () => {
    const base = createSidebarPongState(FIELD);
    const state: SidebarPongState = {
      ...base,
      ball: {
        ...base.ball,
        x: 110,
        y: 286,
        vx: 24,
        vy: 180,
      },
      paddles: {
        ...base.paddles,
        playerX: 74,
      },
    };

    const next = stepSidebarPong(state, FIELD, {
      dtSeconds: 0.1,
      playerTargetX: 110,
    });

    expect(next.ball.vy).toBeLessThan(0);
  });

  it("resets the ball toward the AI after the player misses", () => {
    const base = createSidebarPongState(FIELD);
    const state: SidebarPongState = {
      ...base,
      ball: {
        ...base.ball,
        x: 20,
        y: 308,
        vx: 32,
        vy: 180,
      },
      paddles: {
        ...base.paddles,
        playerX: 120,
      },
    };

    const next = stepSidebarPong(state, FIELD, {
      dtSeconds: 0.1,
      playerTargetX: null,
    });

    expect(next.ball.x).toBe(FIELD.width / 2);
    expect(next.ball.y).toBe(FIELD.height / 2);
    expect(next.ball.vy).toBeLessThan(0);
  });
});
