/**
 * gpuUnavailableMessages.ts
 *
 * The localized explanation for each reason the fluid cannot be computed, shared
 * by the on-screen message and the screen-reader description so both say the
 * same thing. Keyed by reason, so a new one fails to compile until it is explained.
 */

import type { TReadOnlyProperty } from "scenerystack/axon";
import { StringManager } from "../../i18n/StringManager.js";
import type { GpuUnavailableReason } from "../gpu/webgpuSupport.js";

export function getGpuUnavailableMessages(): Record<GpuUnavailableReason, TReadOnlyProperty<string>> {
  const strings = StringManager.getInstance().getWebGPUStrings();
  return {
    noWebGPU: strings.noWebGPUStringProperty,
    noAdapter: strings.noAdapterStringProperty,
    noDevice: strings.noDeviceStringProperty,
    deviceLost: strings.deviceLostStringProperty,
  };
}
