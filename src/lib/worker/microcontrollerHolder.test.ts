import defaultConfig from '$assets/cuttleform.json' assert { type: 'json' }
import { BOTTOM_PLATE_ASSEMBLY_CLEARANCE } from '$lib/geometry/bottomPlate'
import { BOARD_HOLDER_ASSEMBLY_LIFT, BOARD_HOLDER_BOTTOM_CLEARANCE, BOARD_HOLDER_LOCAL_BOTTOM_OFFSET } from '$lib/geometry/microcontrollers'
import { expect, test } from 'bun:test'
import { cuttleConf, newGeometry } from './config'
import { originForConnector, wallSurfacesInner } from './geometry'
import { makePlateMesh } from './model'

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
})
