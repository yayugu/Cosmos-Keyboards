import type { Cuttleform } from '$lib/worker/config'

/** Per-side in-plane gap between an embedded plate and the case inner wall. */
export const BOTTOM_PLATE_XY_CLEARANCE = 0.2 // mm

/** 3D-printing assembly clearance between a plate and case-side components. */
export const BOTTOM_PLATE_ASSEMBLY_CLEARANCE = 0.2 // mm

export function hasEmbeddedPlate(c: Cuttleform) {
  return c.shell.type === 'basic' && c.shell.embedded
}

/** Distance from the case floor to the top of an embedded plate. */
export function embeddedPlateTopOffset(c: Cuttleform) {
  return hasEmbeddedPlate(c) ? c.plateThickness : 0
}

/** Distance case-side mounts move up to sit clear of an embedded plate. */
export function embeddedCaseMountOffset(c: Cuttleform) {
  return hasEmbeddedPlate(c) ? c.plateThickness + BOTTOM_PLATE_ASSEMBLY_CLEARANCE : 0
}
