import defaultConfig from '$assets/cuttleform.json' assert { type: 'json' }
import { BOTTOM_PLATE_ASSEMBLY_CLEARANCE, BOTTOM_PLATE_XY_CLEARANCE } from '$lib/geometry/bottomPlate'
import { BOARD_HOLDER_ASSEMBLY_LIFT, BOARD_HOLDER_BOTTOM_CLEARANCE, BOARD_HOLDER_LOCAL_BOTTOM_OFFSET } from '$lib/geometry/microcontrollers'
import { expect, test } from 'bun:test'
import { cuttleConf, newGeometry } from './config'
import { closedPathArea, innerWallPointAtZ, insetClosedPath, intersectClosedPaths, originForConnector, roundedSideWallPoints, wallSurfacesInner } from './geometry'
import { embeddedPlateOutline, embeddedPlateSectionHeights, makePlateMesh } from './model'

test('raises the complete holder system while leaving its shared plate hole on the plate', () => {
  const config = cuttleConf(defaultConfig.options as any)
  const geo = newGeometry(config)
  const expectedLift = geo.worldZ.clone().multiplyScalar(BOARD_HOLDER_ASSEMBLY_LIFT)

  const sharedName = geo.boardIndicesThatAreScrewsToo[0]
  const mountOnPlate = geo.boardPlatePositions[sharedName].origin()
  const raisedMount = geo.boardPositions[sharedName].origin()
  expect(raisedMount.clone().sub(mountOnPlate).distanceTo(expectedLift)).toBeCloseTo(0)

  const walls = geo.allWallCriticalPoints()
  const baseConnectorOrigin = originForConnector(
    config,
    walls,
    walls.map(wall => wallSurfacesInner(config, wall)),
    geo.connectorIndex,
  )
  expect(geo.connectorOrigin!.origin().sub(baseConnectorOrigin.origin()).distanceTo(expectedLift)).toBeCloseTo(0)

  expect(geo.screwPositions[0].origin().distanceTo(raisedMount)).toBeCloseTo(0)
  expect(geo.casePlateScrewPositions[0].origin().distanceTo(mountOnPlate)).toBeCloseTo(0)
  expect(BOARD_HOLDER_LOCAL_BOTTOM_OFFSET + BOARD_HOLDER_ASSEMBLY_LIFT).toBeCloseTo(BOARD_HOLDER_BOTTOM_CLEARANCE)
})

test('moves an embedded plate inside the case and raises all case-side mounts above it', () => {
  const config = cuttleConf(defaultConfig.options as any)
  config.shell = { type: 'basic', lip: false, embedded: true }
  const geo = newGeometry(config)
  const plateOffset = geo.worldZ.clone().multiplyScalar(config.plateThickness)
  const mountOffset = geo.worldZ.clone().multiplyScalar(config.plateThickness + BOTTOM_PLATE_ASSEMBLY_CLEARANCE)

  const sharedName = geo.boardIndicesThatAreScrewsToo[0]
  const unshiftedSharedMount = geo.boardPlatePositions[sharedName].origin()
  expect(geo.casePlateScrewPositions[0].origin().sub(unshiftedSharedMount).distanceTo(plateOffset)).toBeCloseTo(0)
  expect(geo.boardPositions[sharedName].origin().sub(unshiftedSharedMount).distanceTo(mountOffset)).toBeCloseTo(0)

  const unshiftedCaseMount = geo.justPlateScrewPositions[0].origin()
  expect(geo.justScrewPositions[0].origin().sub(unshiftedCaseMount).distanceTo(mountOffset)).toBeCloseTo(0)
  expect(geo.screwPositions[1].origin().sub(geo.casePlateScrewPositions[1].origin()).length()).toBeCloseTo(BOTTOM_PLATE_ASSEMBLY_CLEARANCE)

  const walls = geo.allWallCriticalPoints()
  const unshiftedConnector = originForConnector(
    config,
    walls,
    walls.map(wall => wallSurfacesInner(config, wall)),
    geo.connectorIndex,
  )
  expect(geo.connectorOrigin!.origin().sub(unshiftedConnector.origin()).distanceTo(mountOffset)).toBeCloseTo(0)

  expect(geo.floorZ).toBeCloseTo(geo.bottomZ)

  const plate = makePlateMesh(config, geo).top
  const plateZ = Array.from(plate.vertices).filter((_, index) => index % 3 === 2)
  expect(Math.min(...plateZ)).toBeCloseTo(geo.bottomZ)
  expect(Math.max(...plateZ)).toBeCloseTo(geo.bottomZ + config.plateThickness)

  const roundedWalls = roundedSideWallPoints(config, geo.allWallCriticalPoints(), geo.worldZ)
  const outlineAtHeight = (height: number) =>
    insetClosedPath(
      roundedWalls.map(wall => {
        const point = innerWallPointAtZ(wall, geo.worldZ, geo.bottomZ + height)
        return [point.dot(geo.worldX), point.dot(geo.worldY)]
      }),
      BOTTOM_PLATE_XY_CLEARANCE,
    )
  const taper = roundedWalls.map(wall =>
    innerWallPointAtZ(wall, geo.worldZ, geo.bottomZ + config.plateThickness)
      .sub(wall.bi.origin())
      .cross(geo.worldZ)
      .length()
  )
  expect(Math.max(...taper)).toBeGreaterThan(0.1)

  const plateOutline = embeddedPlateOutline(config, geo)
  const inspectionHeights = new Set(embeddedPlateSectionHeights(config, geo, roundedWalls))
  const inspectionStep = 0.025
  const numberOfInspectionSteps = Math.ceil(config.plateThickness / inspectionStep)
  for (let i = 0; i <= numberOfInspectionSteps; i++) {
    inspectionHeights.add(config.plateThickness * i / numberOfInspectionSteps)
  }
  for (const height of inspectionHeights) {
    const sharedArea = closedPathArea(intersectClosedPaths([plateOutline, outlineAtHeight(height)]))
    expect(closedPathArea(plateOutline) - sharedArea).toBeLessThan(0.01)
  }

  const outlineCoordinatesAtHeight = (height: number) => {
    const coordinates = new Set<string>()
    for (let i = 0; i < plate.vertices.length; i += 3) {
      const vertex = [plate.vertices[i], plate.vertices[i + 1], plate.vertices[i + 2]]
      const z = vertex[0] * geo.worldZ.x + vertex[1] * geo.worldZ.y + vertex[2] * geo.worldZ.z
      if (Math.abs(z - geo.bottomZ - height) > 1e-4) continue
      const x = vertex[0] * geo.worldX.x + vertex[1] * geo.worldX.y + vertex[2] * geo.worldX.z
      const y = vertex[0] * geo.worldY.x + vertex[1] * geo.worldY.y + vertex[2] * geo.worldY.z
      coordinates.add(`${x.toFixed(4)},${y.toFixed(4)}`)
    }
    return [...coordinates].sort()
  }
  expect(outlineCoordinatesAtHeight(0)).toEqual(outlineCoordinatesAtHeight(config.plateThickness))

  for (const height of [0, config.plateThickness]) {
    for (const point of plateOutline) {
      let closest = Infinity
      for (let i = 0; i < plate.vertices.length; i += 3) {
        const vertex = [plate.vertices[i], plate.vertices[i + 1], plate.vertices[i + 2]]
        const z = vertex[0] * geo.worldZ.x + vertex[1] * geo.worldZ.y + vertex[2] * geo.worldZ.z
        if (Math.abs(z - geo.bottomZ - height) > 1e-4) continue
        const x = vertex[0] * geo.worldX.x + vertex[1] * geo.worldX.y + vertex[2] * geo.worldX.z
        const y = vertex[0] * geo.worldY.x + vertex[1] * geo.worldY.y + vertex[2] * geo.worldY.z
        closest = Math.min(closest, Math.hypot(point[0] - x, point[1] - y))
      }
      expect(closest).toBeLessThan(1e-4)
    }
  }
})
