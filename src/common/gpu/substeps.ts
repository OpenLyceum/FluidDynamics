/**
 * substeps.ts
 *
 * How one frame's worth of simulation time is divided into solver steps.
 *
 * No GPU or scenery dependency: this is arithmetic, and it is unit-tested.
 */

import { MAX_PHYSICS_DT, MAX_SUBSTEPS_PER_FRAME, SUBSTEP_TOLERANCE } from "../../FluidDynamicsConstants.js";

/** `count` solver steps of `dt` seconds each. */
export type SubstepSchedule = {
  readonly count: number;
  readonly dt: number;
};

/**
 * Splits `dt` seconds into steps no longer than MAX_PHYSICS_DT, give or take
 * SUBSTEP_TOLERANCE.
 *
 * The tolerance is what keeps a 60 Hz display at one step per frame: its frames
 * are 1/60 s only on average, and a strict limit would split every slightly long
 * one in two, doubling that frame's GPU work for a fraction of a millisecond.
 *
 * The count is capped, so a long stall drops simulation time instead of turning
 * into a hundred dispatches in one frame.
 */
export function scheduleSubsteps(dt: number): SubstepSchedule {
  if (dt <= 0) {
    return { count: 0, dt: 0 };
  }
  const longest = MAX_PHYSICS_DT * (1 + SUBSTEP_TOLERANCE);
  const count = Math.min(Math.ceil(dt / longest), MAX_SUBSTEPS_PER_FRAME);
  return { count, dt: Math.min(dt / count, longest) };
}
