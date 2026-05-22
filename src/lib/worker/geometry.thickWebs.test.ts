import { expect, test } from 'bun:test'
import type { Cuttleform, CuttleKey, Geometry } from './config'
import { reinforceTriangles, webClearanceOutset } from './geometry.thickWebs'
import Trsf, { Vector } from './modeling/transformation'

const x = new Vector(1, 0, 0)
const y = new Vector(0, 1, 0)
const origin = new Trsf()

function key(partial: Partial<CuttleKey>): CuttleKey {
  return {
    type: 'mx-better',
    aspect: 1,
    keycap: { profile: 'xda', row: 0 },
    ...partial,
  } as CuttleKey
}

test('XDA keycaps reserve their physical 18.15mm footprint on the top web', () => {
  const k = key({})

  expect(webClearanceOutset(k, origin, x, true)).toBeCloseTo(0.075)
  expect(webClearanceOutset(k, origin, y, true)).toBeCloseTo(0.075)
  expect(webClearanceOutset(k, origin, x, false)).toBe(0)
})

test('MX Pumpkin reserves the 19mm PCB width without changing socket size', () => {
  const k = key({ type: 'mx-pumpkin', variant: {} })

  expect(webClearanceOutset(k, origin, x, true)).toBeCloseTo(0.5)
  expect(webClearanceOutset(k, origin, x, false)).toBeCloseTo(0.5)
  expect(webClearanceOutset(k, origin, y, false)).toBe(0)
})

test('explicit key margins satisfy implicit clearance', () => {
  const k = key({ type: 'mx-pumpkin', variant: {}, marginX: 0.5, marginY: 0.5 })

  expect(webClearanceOutset(k, origin, x, true)).toBe(0)
  expect(webClearanceOutset(k, origin, y, false)).toBe(0)
})

test('XDA clearance follows key aspect on each local side', () => {
  const k = key({ aspect: 1.5 })

  expect(webClearanceOutset(k, origin, x, true)).toBeCloseTo(0.1125)
  expect(webClearanceOutset(k, origin, y, true)).toBeCloseTo(0.075)
})

function socketSquare(centerX: number, z: number) {
  const center = new Trsf().translate(centerX, 0, z)
  return [
    center.pretranslated(-9, 9, 0),
    center.pretranslated(9, 9, 0),
    center.pretranslated(9, -9, 0),
    center.pretranslated(-9, -9, 0),
  ]
}

function clearanceFixture(z0: number, z1: number, top = true, keyPartial: Partial<CuttleKey> = { type: 'mx-pumpkin', variant: {} }) {
  const keys = [
    key(keyPartial),
    key(keyPartial),
  ]
  const keyHolesTrsfs = [new Trsf().translate(0, 0, z0), new Trsf().translate(20, 0, z1)]
  const allKeyCriticalPoints = [socketSquare(0, z0), socketSquare(20, z1)]
  const webPoints = top ? allKeyCriticalPoints : allKeyCriticalPoints.map(poly => poly.map(p => p.pretranslated(0, 0, -1)))

  const c = {
    keys,
    webThickness: 1,
    webMinThicknessFactor: 0,
    rounded: {},
    shell: { type: 'basic' },
  } as Cuttleform
  const geo = {
    c,
    keyHolesTrsfs,
    allKeyCriticalPoints2D: [socketSquare(0, 0), socketSquare(20, 0)],
    solveTriangularization: {
      boundary: [],
      removedTriangles: [],
      innerBoundary: [],
    },
    worldZ: new Vector(0, 0, 1),
    bottomZ: 0,
  } as Geometry

  return reinforceTriangles(
    c,
    geo,
    [[1, 2, 7], [1, 7, 4]],
    webPoints,
    geo.worldZ,
    geo.bottomZ,
    top,
  )
}

test('sloped neighboring Pumpkin edge gets flat clearance aprons only on the shared sides', () => {
  const reinforced = clearanceFixture(1, 0)

  expect(reinforced.allPts[0].origin().x).toBeCloseTo(-9)
  expect(reinforced.allPts[1].origin().x).toBeCloseTo(9.5)
  expect(reinforced.allPts[2].origin().x).toBeCloseTo(9.5)
  expect(reinforced.allPts[3].origin().x).toBeCloseTo(-9)
  expect(reinforced.allPts[4].origin().x).toBeCloseTo(10.5)
  expect(reinforced.allPts[5].origin().x).toBeCloseTo(29)
  expect(reinforced.allPts[6].origin().x).toBeCloseTo(29)
  expect(reinforced.allPts[7].origin().x).toBeCloseTo(10.5)
})

test('bottom web reserves Pumpkin PCB clearance on sloped shared sides', () => {
  const reinforced = clearanceFixture(1, 0, false)

  expect(reinforced.allPts[1].origin().x).toBeCloseTo(9.5)
  expect(reinforced.allPts[2].origin().x).toBeCloseTo(9.5)
  expect(reinforced.allPts[4].origin().x).toBeCloseTo(10.5)
  expect(reinforced.allPts[7].origin().x).toBeCloseTo(10.5)
})

test('non-Pumpkin XDA keys get the smaller keycap apron on top web only', () => {
  const top = clearanceFixture(1, 0, true, { type: 'mx-better' })
  const bottom = clearanceFixture(1, 0, false, { type: 'mx-better' })

  expect(top.allPts[1].origin().x).toBeCloseTo(9.075)
  expect(top.allPts[2].origin().x).toBeCloseTo(9.075)
  expect(top.allPts[4].origin().x).toBeCloseTo(10.925)
  expect(top.allPts[7].origin().x).toBeCloseTo(10.925)
  expect(bottom.allPts[1].origin().x).toBeCloseTo(9)
  expect(bottom.allPts[4].origin().x).toBeCloseTo(11)
})

test('level neighboring Pumpkin edge does not get an implicit clearance apron', () => {
  const reinforced = clearanceFixture(0, 0)

  expect(reinforced.allPts[1].origin().x).toBeCloseTo(9)
  expect(reinforced.allPts[2].origin().x).toBeCloseTo(9)
})
