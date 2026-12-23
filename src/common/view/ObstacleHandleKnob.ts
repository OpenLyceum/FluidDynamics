/**
 * ObstacleHandleKnob.ts
 *
 * The visible grip shared by the obstacle's handles.
 *
 * The body is drawn by the display shader (see ObstacleHandleNode for why
 * Scenery never draws it), so a handle can only mark itself: a small dot with
 * a dark rim so it reads on both the dark body and the bright dye field. The
 * dot is deliberately tiny — it sits on the body's outline and must not cover
 * flow the learner is looking at — so the hit area is an invisible larger
 * circle around it, which is also the focusable node carrying the keyboard
 * interaction.
 *
 * ── Keeping clear of the middle ───────────────────────────────────────────────
 * Pressing the middle of the body has to move it, and the knobs sit above the
 * translation handle, so none of them may reach there. Two things ensure it. A
 * knob is never drawn closer to the centre than KNOB_MIN_OFFSET_PX, which on a
 * small body puts it off the edge it controls. And the extra area a finger gets
 * is shifted outward, so that it grows away from the centre and not over it.
 */

import type { TReadOnlyProperty } from "scenerystack/axon";
import type { Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Circle } from "scenerystack/scenery";
import FluidDynamicsColors from "../../FluidDynamicsColors.js";
import { KNOB_DOT_RADIUS_PX, KNOB_HIT_RADIUS_PX, KNOB_TOUCH_DILATION_PX } from "../../FluidDynamicsConstants.js";

/**
 * The invisible hit/focus circle. The caller adds its input listeners here,
 * then the visible dot as a child. Accessibility names are supplied here
 * because every handle knob answers to a different description.
 */
export function createKnobHitArea(
  accessibleName: TReadOnlyProperty<string>,
  accessibleHelpText: TReadOnlyProperty<string>,
): Circle {
  return new Circle(KNOB_HIT_RADIUS_PX, {
    // Transparent rather than invisible: an invisible Node is removed from the
    // parallel DOM and can be neither focused nor hit-tested.
    fill: FluidDynamicsColors.hitAreaColorProperty,
    cursor: "pointer",
    tagName: "div",
    focusable: true,
    focusHighlight: Shape.circle(0, 0, KNOB_HIT_RADIUS_PX + 2),
    accessibleName,
    accessibleHelpText,
  });
}

/**
 * Puts a knob at `offset` from the body's centre, both in view pixels, with its
 * touch area reaching away from the centre.
 */
export function placeKnob(knob: Circle, centre: Vector2, offset: Vector2): void {
  knob.translation = centre.plus(offset);
  const outward = offset.withMagnitude(KNOB_TOUCH_DILATION_PX);
  knob.touchArea = Shape.circle(outward.x, outward.y, KNOB_HIT_RADIUS_PX + KNOB_TOUCH_DILATION_PX);
}

/** The visible dot, centered in its hit area. */
export function createKnobDot(): Circle {
  return new Circle(KNOB_DOT_RADIUS_PX, {
    fill: FluidDynamicsColors.accentColorProperty,
    stroke: FluidDynamicsColors.handleKnobStrokeColorProperty,
    lineWidth: 2,
    pickable: false,
  });
}
