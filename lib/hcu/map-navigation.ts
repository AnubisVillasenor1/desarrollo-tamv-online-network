/**
 * Pure navigation math for the HCU 3D field (components/hcu/hcu-3d-canvas.tsx).
 * Kept dependency-free so the interaction rules are unit-testable without a DOM.
 */

export const HCU_ZOOM_MIN = 0.5
export const HCU_ZOOM_MAX = 2.5

export function clampHcuZoom(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(HCU_ZOOM_MAX, Math.max(HCU_ZOOM_MIN, value))
}

/**
 * Target zoom for a two-pointer pinch: scale the zoom captured when the
 * pinch started by the ratio between the current and initial finger
 * distance. Degenerate distances leave the zoom unchanged.
 */
export function pinchZoomTarget(startZoom: number, startDistance: number, currentDistance: number): number {
  if (!(startDistance > 0) || !(currentDistance > 0)) return clampHcuZoom(startZoom)
  return clampHcuZoom(startZoom * (currentDistance / startDistance))
}

/**
 * Next atom id when cycling the visible (filtered) atoms from the keyboard.
 * Wraps around; an unknown/absent current selection enters at the first
 * (forward) or last (backward) visible atom. Empty list yields null.
 */
export function cycleVisibleAtomId(visibleAtomIds: readonly string[], currentId: string | null, direction: 1 | -1): string | null {
  if (!visibleAtomIds.length) return null
  const index = currentId ? visibleAtomIds.indexOf(currentId) : -1
  if (index === -1) return direction === 1 ? visibleAtomIds[0] : visibleAtomIds[visibleAtomIds.length - 1]
  return visibleAtomIds[(index + direction + visibleAtomIds.length) % visibleAtomIds.length]
}

/**
 * Motion policy: the field never starts moving on its own (no autoplay).
 * A reduced-motion preference always pauses; clearing that preference does
 * not restart motion — only the explicit user control does.
 */
export function motionAfterPreferenceChange(playing: boolean, prefersReducedMotion: boolean): boolean {
  return prefersReducedMotion ? false : playing
}
