/**
 * Reader Pipeline bootstrap.
 *
 * A single idempotent call that registers workflows and starts consumers.
 * Reader UI code just imports `bootstrapReaderPlatform()` once.
 */

import { registerReaderWorkflows } from "./reader-workflows";
import { startReaderConsumers } from "./reader-consumers";

let booted = false;

export function bootstrapReaderPlatform(): void {
  if (booted) return;
  booted = true;
  registerReaderWorkflows();
  startReaderConsumers();
}

export function isReaderPlatformBooted(): boolean {
  return booted;
}
