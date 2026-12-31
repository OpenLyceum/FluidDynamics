/**
 * FlowRegime.ts
 *
 * Classification of flow past a bluff body by Reynolds number.
 *
 * The four regimes below are the textbook stages of flow past a circular
 * cylinder, and they are what this simulation exists to show. The numeric
 * thresholds live in FluidDynamicsConstants.ts with every other named number;
 * this file owns only the vocabulary and the classification rule.
 *
 * They hold for a circular cylinder only. A thin plate along the flow or a slim
 * airfoil leaves a steady wake at a Reynolds number where a cylinder sheds, so
 * {@link flowRegimeFor} names no regime for any other body.
 *
 * A TypeScript `enum` is not usable here: tsconfig sets `erasableSyntaxOnly`.
 */

import { RE_SEPARATION, RE_SHEDDING_ONSET, RE_TURBULENT_ONSET } from "../../FluidDynamicsConstants.js";
import type { ObstacleShape } from "./ObstacleShape.js";

/**
 * Flow regimes, ordered by increasing Reynolds number.
 * @internal Exported for unit tests; not part of the application API.
 */
export const FLOW_REGIMES = ["creeping", "steadyWake", "vortexShedding", "turbulent"] as const;

export type FlowRegime = (typeof FLOW_REGIMES)[number];

/**
 * Classifies a Reynolds number into the regime the learner should see.
 *
 * Boundaries are exclusive-below / inclusive-at: exactly RE_SHEDDING_ONSET is
 * already "vortexShedding", matching the convention that the named value is
 * where the new behaviour begins.
 * @internal Exported for unit tests; not part of the application API.
 */
export function classifyFlowRegime(reynoldsNumber: number): FlowRegime {
  if (reynoldsNumber < RE_SEPARATION) {
    return "creeping";
  }
  if (reynoldsNumber < RE_SHEDDING_ONSET) {
    return "steadyWake";
  }
  if (reynoldsNumber < RE_TURBULENT_ONSET) {
    return "vortexShedding";
  }
  return "turbulent";
}

/**
 * The regime of the flow past a given body, or null where the cylinder's
 * thresholds say nothing: with no body at all, and for every body that is not
 * round. An ellipse with both foci at its centre is a circle.
 */
export function flowRegimeFor(shape: ObstacleShape, focalRadius: number, reynoldsNumber: number): FlowRegime | null {
  const isRound = shape === "cylinder" || (shape === "ellipse" && focalRadius === 0);
  return isRound ? classifyFlowRegime(reynoldsNumber) : null;
}

/**
 * Reynolds number Re = U·D/ν for flow of speed U past a body of diameter D in a
 * fluid of kinematic viscosity ν.
 *
 * Returns Infinity for ν = 0 — an inviscid fluid has no finite Reynolds number,
 * and Infinity classifies as "turbulent", which is the honest visual answer.
 */
export function computeReynoldsNumber(flowSpeed: number, obstacleDiameter: number, kinematicViscosity: number): number {
  return (flowSpeed * obstacleDiameter) / kinematicViscosity;
}
