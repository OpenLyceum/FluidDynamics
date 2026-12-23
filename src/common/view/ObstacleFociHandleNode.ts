/**
 * ObstacleFociHandleNode.ts
 *
 * The two knobs that flatten the ellipse, one off each end of its short axis.
 *
 * The model stores the ellipse as its foci define it: the focal half-separation
 * c, where 0 is a disk, and the angle of attack, which is the direction of the
 * line through the foci. The knobs do not sit on the foci themselves, though. On
 * a disk both foci are at the centre, which is where a press has to move the
 * body, and on the rest of the long axis they would cover the size knob. So the
 * learner pushes the ellipse's flat sides in and out instead, which sets the
 * short half-axis b, and c follows from it. The two knobs mirror each other.
 *
 * Shown on the Lab screen only, while the shape is the ellipse.
 */

import { Multilink, type NumberProperty } from "scenerystack/axon";
import { toFixed, Vector2, type Vector2Property } from "scenerystack/dot";
import { type ModelViewTransform2, StringUtils } from "scenerystack/phetcommon";
import { type Circle, DragListener, Node } from "scenerystack/scenery";
import {
  ANGLE_KEYBOARD_STEP_DEG,
  FOCAL_KEYBOARD_STEP_M,
  KNOB_STANDOFF_PX,
  OBSTACLE_FOCAL_MAX_FRACTION,
} from "../../FluidDynamicsConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import { type PolarDrag, polarDragAt, startPolarDrag } from "../model/ObstacleDrag.js";
import {
  ellipseMinorSemiAxis,
  focalRadiusForMinorSemiAxis,
  maxFocalRadius,
  wrapAngleOfAttackDeg,
} from "../model/ObstacleGeometry.js";
import { createArrowKeyListener, keyboardStep } from "./ObstacleHandleKeyboard.js";
import { createKnobDot, createKnobHitArea, placeKnob } from "./ObstacleHandleKnob.js";

export class ObstacleFociHandleNode extends Node {
  private readonly disposeObstacleFociHandleNode: () => void;

  public constructor(
    centerProperty: Vector2Property,
    diameterProperty: NumberProperty,
    focalRadiusProperty: NumberProperty,
    angleOfAttackProperty: NumberProperty,
    modelViewTransform: ModelViewTransform2,
  ) {
    super();

    const a11y = StringManager.getInstance().getFluidA11yStrings();
    // Both knobs write the same two properties and share one listener body,
    // differing only in where the pointer happens to be — but they must not
    // share an accessible name, or a screen-reader user tabbing through hears
    // the same words twice with no way to tell which knob they are on. The
    // help text is genuinely the same for both, so that one is shared.
    const firstKnob = createKnobHitArea(
      a11y.firstRoundnessHandleStringProperty,
      a11y.roundnessHandleHelpTextStringProperty,
    );
    const oppositeKnob = createKnobHitArea(
      a11y.oppositeRoundnessHandleStringProperty,
      a11y.roundnessHandleHelpTextStringProperty,
    );
    firstKnob.addChild(createKnobDot());
    oppositeKnob.addChild(createKnobDot());
    this.addChild(firstKnob);
    this.addChild(oppositeKnob);

    const positionListener = Multilink.multilink(
      [centerProperty, diameterProperty, focalRadiusProperty, angleOfAttackProperty],
      (centre, diameter, focalRadius, angleDeg) => {
        const alpha = (angleDeg * Math.PI) / 180;
        // The short axis, a quarter turn from the leading edge.
        const direction = new Vector2(Math.sin(alpha), Math.cos(alpha));
        const edge = modelViewTransform.modelToViewDelta(
          direction.timesScalar(ellipseMinorSemiAxis(diameter, focalRadius)),
        );
        const offset = edge.withMagnitude(edge.magnitude + KNOB_STANDOFF_PX);
        const centreView = modelViewTransform.modelToViewPosition(centre);
        placeKnob(firstKnob, centreView, offset);
        placeKnob(oppositeKnob, centreView, offset.negated());
      },
    );

    const toModel = (globalPoint: Vector2): Vector2 =>
      modelViewTransform.viewToModelPosition(this.globalToLocalPoint(globalPoint));

    let polarDrag: PolarDrag | null = null;

    // Pointer-only: the arrow keys already move the foci through createArrowKeyListener
    // (ObstacleHandleKeyboard HotkeyData). A RichDragListener would bind them twice.
    // Both knobs drag alike, because the arithmetic is relative to the press.
    const createDragListener = (knob: Circle): DragListener =>
      new DragListener({
        targetNode: knob,
        start: (event) => {
          polarDrag = startPolarDrag(
            centerProperty.value,
            toModel(event.pointer.point),
            ellipseMinorSemiAxis(diameterProperty.value, focalRadiusProperty.value),
            angleOfAttackProperty.value,
          );
        },
        drag: (event) => {
          if (polarDrag !== null) {
            const { length, angleDeg } = polarDragAt(polarDrag, toModel(event.pointer.point));
            focalRadiusProperty.value = focalRadiusForMinorSemiAxis(
              diameterProperty.value,
              length,
              OBSTACLE_FOCAL_MAX_FRACTION,
            );
            angleOfAttackProperty.value = wrapAngleOfAttackDeg(angleDeg);
          }
        },
        end: () => {
          polarDrag = null;
        },
      });
    const firstDragListener = createDragListener(firstKnob);
    const oppositeDragListener = createDragListener(oppositeKnob);
    firstKnob.addInputListener(firstDragListener);
    oppositeKnob.addInputListener(oppositeDragListener);

    // Both knobs move the foci the same way: ↑/↓ pulls them apart or together,
    // ←/→ swings the major axis around.
    const applyKeys = (focalDelta: number, angleDelta: number): void => {
      focalRadiusProperty.value = Math.min(
        Math.max(focalRadiusProperty.value + focalDelta, 0),
        maxFocalRadius(diameterProperty.value, OBSTACLE_FOCAL_MAX_FRACTION),
      );
      angleOfAttackProperty.value = wrapAngleOfAttackDeg(angleOfAttackProperty.value + angleDelta);
    };

    const focalStep = (fine: boolean) => keyboardStep(FOCAL_KEYBOARD_STEP_M, fine);
    const angleStep = (fine: boolean) => keyboardStep(ANGLE_KEYBOARD_STEP_DEG, fine);

    // As on the other knobs: the ellipse is painted by the display shader, so
    // an arrow press is silent to a screen reader unless it is announced. The
    // response goes to whichever knob has focus.
    const announceFocal = (knob: Circle): void => {
      knob.addAccessibleResponse(
        StringUtils.fillIn(a11y.focalResponsePatternStringProperty.value, {
          value: toFixed(focalRadiusProperty.value, 2),
        }),
      );
    };
    const announceAngle = (knob: Circle): void => {
      knob.addAccessibleResponse(
        StringUtils.fillIn(a11y.angleResponsePatternStringProperty.value, {
          value: toFixed(angleOfAttackProperty.value, 0),
        }),
      );
    };

    // One set of actions, bound to whichever knob is reporting them.
    const keyActionsFor = (knob: Circle) => ({
      up: (fine: boolean) => {
        applyKeys(focalStep(fine), 0);
        announceFocal(knob);
      },
      down: (fine: boolean) => {
        applyKeys(-focalStep(fine), 0);
        announceFocal(knob);
      },
      left: (fine: boolean) => {
        applyKeys(0, angleStep(fine));
        announceAngle(knob);
      },
      right: (fine: boolean) => {
        applyKeys(0, -angleStep(fine));
        announceAngle(knob);
      },
    });

    const firstKeyListener = createArrowKeyListener(keyActionsFor(firstKnob));
    const oppositeKeyListener = createArrowKeyListener(keyActionsFor(oppositeKnob));
    firstKnob.addInputListener(firstKeyListener);
    oppositeKnob.addInputListener(oppositeKeyListener);

    this.disposeObstacleFociHandleNode = () => {
      firstKnob.removeInputListener(firstKeyListener);
      oppositeKnob.removeInputListener(oppositeKeyListener);
      firstKeyListener.dispose();
      oppositeKeyListener.dispose();
      firstKnob.removeInputListener(firstDragListener);
      oppositeKnob.removeInputListener(oppositeDragListener);
      firstDragListener.dispose();
      oppositeDragListener.dispose();
      positionListener.dispose();
    };
  }

  public override dispose(): void {
    this.disposeObstacleFociHandleNode();
    super.dispose();
  }
}
