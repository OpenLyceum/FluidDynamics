/**
 * ObstacleDrag.ts
 *
 * The arithmetic of dragging one of the obstacle's knobs, kept free of scenery
 * so it is unit-testable.
 *
 * Every drag is measured *relative to the press*: what matters is how much
 * farther from the body's centre, and how far around it, the pointer has gone
 * since then. That does two jobs. A knob may sit away from the edge it controls
 * (see ObstacleHandleKnob.ts) without the body jumping to the pointer when it is
 * grabbed. And the centre is the one the body had at the press: growing a body
 * beside a wall slides its centre away, and measuring from the moving centre
 * would read that slide as more growth, and run away.
 */

import type { Vector2 } from "scenerystack/dot";

/** A knob drag in progress. */
export type PolarDrag = {
  /** The body's centre at the press, in metres. */
  readonly centre: Vector2;
  /** Pointer distance from the centre, minus the length being dragged, in metres. */
  readonly lengthOffset: number;
  /** Pointer direction plus the angle of attack, in degrees. */
  readonly angleOffset: number;
};

const toDegrees = (radians: number): number => (radians * 180) / Math.PI;

/**
 * Begins a drag at `pointer` of a knob that controls `length` (metres from the
 * centre) and the angle of attack.
 */
export function startPolarDrag(centre: Vector2, pointer: Vector2, length: number, angleDeg: number): PolarDrag {
  const offset = pointer.minus(centre);
  return {
    centre: centre.copy(),
    lengthOffset: offset.magnitude - length,
    angleOffset: toDegrees(offset.angle) + angleDeg,
  };
}

/**
 * The length and angle of attack the pointer asks for now. Neither is limited
 * to a legal range here; the angle may be off by whole turns.
 *
 * The angle runs against the pointer's own because a positive angle of attack
 * turns the body clockwise.
 */
export function polarDragAt(drag: PolarDrag, pointer: Vector2): { readonly length: number; readonly angleDeg: number } {
  const offset = pointer.minus(drag.centre);
  return {
    length: offset.magnitude - drag.lengthOffset,
    angleDeg: drag.angleOffset - toDegrees(offset.angle),
  };
}
