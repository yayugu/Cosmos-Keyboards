import defaultConfig from '$assets/cuttleform.json' assert { type: 'json' }
import { BOARD_HOLDER_ASSEMBLY_LIFT, BOARD_HOLDER_BOTTOM_CLEARANCE, BOARD_HOLDER_LOCAL_BOTTOM_OFFSET } from '$lib/geometry/microcontrollers'
import { expect, test } from 'bun:test'
import { cuttleConf, newGeometry } from './config'
import { originForConnector, wallSurfacesInner } from './geometry'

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
