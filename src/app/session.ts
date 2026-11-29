/**
 * In-memory session flags. Live queries update one tick after a write, so right after
 * "Save product" the router could still see `onboardingDone = false` and bounce back to Welcome.
 * This flag closes that gap; the stored setting remains the source of truth on the next start.
 */
let onboardingFinished = false;

export function markOnboardingFinished(): void {
  onboardingFinished = true;
}

export function isOnboardingFinishedInSession(): boolean {
  return onboardingFinished;
}

/** For tests. */
export function resetSession(): void {
  onboardingFinished = false;
}
