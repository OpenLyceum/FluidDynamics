/**
 * Tests for how a frame's time is divided into solver steps.
 */

import { describe, expect, it } from "vitest";
import { scheduleSubsteps } from "../src/common/gpu/substeps.js";
import { MAX_PHYSICS_DT, MAX_SUBSTEPS_PER_FRAME, SUBSTEP_TOLERANCE } from "../src/FluidDynamicsConstants.js";

const FRAME = 1 / 60;

describe("scheduleSubsteps", () => {
  it("runs one step for an ordinary frame, including one that ran slightly long", () => {
    for (const dt of [FRAME, FRAME * 0.95, FRAME * 1.05]) {
      expect(scheduleSubsteps(dt)).toEqual({ count: 1, dt });
    }
  });

  it("splits a frame that is genuinely too long, without losing time", () => {
    const { count, dt } = scheduleSubsteps(2 * FRAME);
    expect(count).toBe(2);
    expect(count * dt).toBeCloseTo(2 * FRAME, 12);
  });

  it("caps the work after a stall, dropping the time it cannot cover", () => {
    const { count, dt } = scheduleSubsteps(10);
    expect(count).toBe(MAX_SUBSTEPS_PER_FRAME);
    expect(dt).toBeLessThanOrEqual(MAX_PHYSICS_DT * (1 + SUBSTEP_TOLERANCE) + 1e-12);
  });

  it("does nothing for a frame of no length", () => {
    expect(scheduleSubsteps(0)).toEqual({ count: 0, dt: 0 });
  });
});
