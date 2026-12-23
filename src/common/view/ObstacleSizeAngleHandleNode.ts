/**
 * ObstacleSizeAngleHandleNode.ts
 *
 * The knob on the obstacle's leading edge, which sizes and tilts the body in
 * one gesture: the knob's polar coordinates around the body's centre set the
 * model's size and angle properties. A drag counts from where it was pressed —
 * see ObstacleDrag.ts for why.
 *
 *   dragging it outward            → larger body   (diameter grows by 2 × the pull)
 *   dragging it around the centre  → tilted body   (angle of attack)
 *   ↑/↓                            → size, ←/→     → angle (Shift = finer)
 *
 * A cylinder has no nose to tilt, so on the Intro screen the same knob is purely
 * the size handle: it is named and described as one, and ←/→ do nothing. A
 * pointer drag still writes the angle, which only makes the knob follow the
 * pointer around the body.
 *
 * Like ObstacleHandleNode, this node draws no part of the body itself; it is
 * a knob (see ObstacleHandleKnob) positioned where the display shader draws
 * the leading edge, or just off it when the body is too small to hold a knob.
 */

import { DerivedProperty, Multilink, type NumberProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { toFixed, Vector2, type Vector2Property } from "scenerystack/dot";
import type { ModelViewTransform2 } from "scenerystack/phetcommon";
import { StringUtils } from "scenerystack/phetcommon";
import { DragListener, Node } from "scenerystack/scenery";
import {
  ANGLE_KEYBOARD_STEP_DEG,
  KNOB_MIN_OFFSET_PX,
  OBSTACLE_DIAMETER_RANGE,
  SIZE_KEYBOARD_STEP_M,
} from "../../FluidDynamicsConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import { type PolarDrag, polarDragAt, startPolarDrag } from "../model/ObstacleDrag.js";
import { constrainAngleOfAttackDeg } from "../model/ObstacleGeometry.js";
import type { ObstacleShape } from "../model/ObstacleShape.js";
import { createArrowKeyListener, keyboardStep } from "./ObstacleHandleKeyboard.js";
import { createKnobDot, createKnobHitArea, placeKnob } from "./ObstacleHandleKnob.js";

export class ObstacleSizeAngleHandleNode extends Node {
  private readonly disposeObstacleSizeAngleHandleNode: () => void;

  public constructor(
    centerProperty: Vector2Property,
    diameterProperty: NumberProperty,
    angleOfAttackProperty: NumberProperty,
    shapeProperty: TReadOnlyProperty<ObstacleShape>,
    modelViewTransform: ModelViewTransform2,
  ) {
    super();

    const a11y = StringManager.getInstance().getFluidA11yStrings();
    const nameProperty = new DerivedProperty(
      [shapeProperty, a11y.sizeHandleStringProperty, a11y.sizeAngleHandleStringProperty],
      (shape, size, sizeAndAngle) => (shape === "cylinder" ? size : sizeAndAngle),
    );
    const helpTextProperty = new DerivedProperty(
      [shapeProperty, a11y.sizeHandleHelpTextStringProperty, a11y.sizeAngleHandleHelpTextStringProperty],
      (shape, size, sizeAndAngle) => (shape === "cylinder" ? size : sizeAndAngle),
    );
    const knob = createKnobHitArea(nameProperty, helpTextProperty);
    knob.addChild(createKnobDot());
    this.addChild(knob);

    // The leading edge, in the frame the shader's toChordFrame expects: at
    // angle of attack α it sits at world angle 180° − α from the body's
    // centre, i.e. on the side tilted up into the flow.
    const positionListener = Multilink.multilink(
      [centerProperty, diameterProperty, angleOfAttackProperty],
      (centre, diameter, angleDeg) => {
        const alpha = (angleDeg * Math.PI) / 180;
        const direction = new Vector2(-Math.cos(alpha), Math.sin(alpha));
        const edge = modelViewTransform.modelToViewDelta(direction.timesScalar(diameter / 2));
        placeKnob(
          knob,
          modelViewTransform.modelToViewPosition(centre),
          edge.withMagnitude(Math.max(edge.magnitude, KNOB_MIN_OFFSET_PX)),
        );
      },
    );

    // This node sits at the ScreenView's origin, so its local frame is the
    // frame modelViewTransform maps from — same contract as FluidFieldNode.
    const toModel = (globalPoint: Vector2): Vector2 =>
      modelViewTransform.viewToModelPosition(this.globalToLocalPoint(globalPoint));

    const setAngle = (angleDeg: number): void => {
      angleOfAttackProperty.value = constrainAngleOfAttackDeg(
        shapeProperty.value,
        angleDeg,
        angleOfAttackProperty.value,
      );
    };

    let polarDrag: PolarDrag | null = null;

    // Pointer-only: the arrow keys already change size and angle through createArrowKeyListener
    // (ObstacleHandleKeyboard HotkeyData). A RichDragListener would bind them twice.
    const dragListener = new DragListener({
      targetNode: knob,
      start: (event) => {
        polarDrag = startPolarDrag(
          centerProperty.value,
          toModel(event.pointer.point),
          diameterProperty.value / 2,
          angleOfAttackProperty.value,
        );
      },
      drag: (event) => {
        if (polarDrag !== null) {
          const { length, angleDeg } = polarDragAt(polarDrag, toModel(event.pointer.point));
          diameterProperty.value = OBSTACLE_DIAMETER_RANGE.constrainValue(2 * length);
          setAngle(angleDeg);
        }
      },
      end: () => {
        polarDrag = null;
      },
    });
    knob.addInputListener(dragListener);

    // A knob change is invisible to a screen reader: the body it resizes is
    // painted by the display shader, and the field's live paragraph is on the
    // field node, not here, so nothing is announced while focus is on the knob.
    // Each arrow press therefore reports the value it just produced.
    const announceSize = (): void => {
      knob.addAccessibleResponse(
        StringUtils.fillIn(a11y.sizeResponsePatternStringProperty.value, {
          value: toFixed(diameterProperty.value, 2),
        }),
      );
    };
    const announceAngle = (): void => {
      knob.addAccessibleResponse(
        StringUtils.fillIn(a11y.angleResponsePatternStringProperty.value, {
          value: toFixed(angleOfAttackProperty.value, 0),
        }),
      );
    };

    const turn = (deltaDeg: number): void => {
      // Consumed even on a cylinder, so the key does not scroll the page instead.
      if (shapeProperty.value !== "cylinder") {
        setAngle(angleOfAttackProperty.value + deltaDeg);
        announceAngle();
      }
    };

    const keyListener = createArrowKeyListener({
      up: (fine) => {
        diameterProperty.value = OBSTACLE_DIAMETER_RANGE.constrainValue(
          diameterProperty.value + keyboardStep(SIZE_KEYBOARD_STEP_M, fine),
        );
        announceSize();
      },
      down: (fine) => {
        diameterProperty.value = OBSTACLE_DIAMETER_RANGE.constrainValue(
          diameterProperty.value - keyboardStep(SIZE_KEYBOARD_STEP_M, fine),
        );
        announceSize();
      },
      left: (fine) => turn(keyboardStep(ANGLE_KEYBOARD_STEP_DEG, fine)),
      right: (fine) => turn(-keyboardStep(ANGLE_KEYBOARD_STEP_DEG, fine)),
    });
    knob.addInputListener(keyListener);

    this.disposeObstacleSizeAngleHandleNode = () => {
      knob.removeInputListener(keyListener);
      keyListener.dispose();
      knob.removeInputListener(dragListener);
      dragListener.dispose();
      positionListener.dispose();
      nameProperty.dispose();
      helpTextProperty.dispose();
    };
  }

  public override dispose(): void {
    this.disposeObstacleSizeAngleHandleNode();
    super.dispose();
  }
}
