/**
 * sliderTracks.ts
 *
 * How a slider's track maps onto the quantity it sets: evenly, or by equal
 * factors for a quantity that spans orders of magnitude.
 */

import { DynamicProperty, type NumberProperty, Property } from "scenerystack/axon";
import { Range, toFixed } from "scenerystack/dot";
import { VISCOSITY_KEYBOARD_STEPS_DECADES, VISCOSITY_SIGNIFICANT_FIGURES } from "../../FluidDynamicsConstants.js";

/** What a slider's thumb moves: a Property, its range, and its keyboard steps, all in the track's own units. */
export type SliderTrack = {
  readonly property: NumberProperty | DynamicProperty<number, number, NumberProperty>;
  readonly range: Range;
  readonly keyboardStep: number;
  readonly shiftKeyboardStep: number;
  readonly pageKeyboardStep: number;
  readonly dispose?: () => void;
};

/** A track on which equal distances are equal differences. */
export function linearTrack(property: NumberProperty, range: Range): SliderTrack {
  return {
    property,
    range,
    // Twenty steps across the range: fine enough to explore a transition,
    // coarse enough that holding an arrow key crosses the range in a second.
    keyboardStep: range.getLength() / 20,
    shiftKeyboardStep: range.getLength() / 100,
    pageKeyboardStep: range.getLength() / 5,
  };
}

/**
 * A track on which equal distances are equal *factors*, for a quantity that spans
 * orders of magnitude. Viscosity runs over two and a half decades and the wake
 * changes character in the lowest one, which a linear track squeezes into its
 * first few pixels.
 */
export function logarithmicTrack(property: NumberProperty, range: Range): SliderTrack {
  const sourceProperty = new Property(property);
  const logProperty = new DynamicProperty<number, number, NumberProperty>(sourceProperty, {
    bidirectional: true,
    map: (value: number) => Math.log10(value),
    // Constrained because 10^log10(min) can land a rounding error below min.
    inverseMap: (log: number) => range.constrainValue(10 ** log),
  });
  return {
    property: logProperty,
    range: new Range(Math.log10(range.min), Math.log10(range.max)),
    keyboardStep: VISCOSITY_KEYBOARD_STEPS_DECADES.normal,
    shiftKeyboardStep: VISCOSITY_KEYBOARD_STEPS_DECADES.shift,
    pageKeyboardStep: VISCOSITY_KEYBOARD_STEPS_DECADES.page,
    dispose: () => {
      logProperty.dispose();
      sourceProperty.dispose();
    },
  };
}

/**
 * A viscosity to a fixed number of significant figures, so that a keyboard step
 * changes the readout at the bottom of the range as it does at the top.
 */
export function formatViscosity(viscosity: number): string {
  const decimals = VISCOSITY_SIGNIFICANT_FIGURES - 1 - Math.floor(Math.log10(viscosity));
  return toFixed(viscosity, Math.max(decimals, 0));
}
