let bypassDepth = 0;
let bypassGraceUntil = 0;

/**
 * Call before launching an in-app native dialog/picker (contacts, camera, gallery,
 * biometrics, share sheet, in-app browser, date picker, etc.) so returning to the app
 * does not trigger "Lock immediately".
 */
export function beginAppLockBypass(): void {
  bypassDepth += 1;
}

/**
 * Call in a `finally` block after the native dialog/picker finishes.
 * Keeps a short grace window so the AppState -> 'active' event that fires
 * right after the promise resolves is also ignored.
 */
export function endAppLockBypass(graceMs = 2500): void {
  bypassDepth = Math.max(0, bypassDepth - 1);
  bypassGraceUntil = Math.max(bypassGraceUntil, Date.now() + graceMs);
}

/**
 * Returns true if App Lock should currently ignore background/inactive transitions.
 */
export function isAppLockBypassed(): boolean {
  return bypassDepth > 0 || Date.now() < bypassGraceUntil;
}

/**
 * Convenience wrapper around any async native picker / system sheet / browser call.
 */
export async function runWithoutAppLock<T>(
  fn: () => Promise<T>,
  graceMs = 2500,
): Promise<T> {
  beginAppLockBypass();
  try {
    return await fn();
  } finally {
    endAppLockBypass(graceMs);
  }
}