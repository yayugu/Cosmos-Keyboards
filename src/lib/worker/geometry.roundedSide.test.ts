import { expect, test } from 'bun:test'
import type { Cuttleform } from './config'
import { innerWallPointAtZ, insetClosedPath, intersectClosedPaths, roundedSideWallPoints, type WallCriticalPoints } from './geometry'
import Trsf, { Vector } from './modeling/transformation'

const worldZ = new Vector(0, 0, 1)

function point([x, y]: [number, number], z = 0) {
  return new Trsf().translate(x, y, z)
}

function walls(outer: [number, number][], inner: [number, number][]): WallCriticalPoints[] {
  return outer.map((outside, i) => ({
    ti: point(inner[i], 10),
    to: point(outside, 10),
    mi: point(inner[i], 5),
    ki: point(inner[i], 8),
    mo: point(outside, 5),
    bi: point(inner[i]),
    bo: point(outside),
    pt: i,
    nRoundNext: false,
    nRoundPrev: false,
  }))
}

function config(radius: number, wallThickness = 4) {
  return { rounded: { side: { radius } }, wallThickness } as Cuttleform
}

function distanceXY(transform: Trsf, center: [number, number]) {
  const origin = transform.origin()
  return Math.hypot(origin.x - center[0], origin.y - center[1])
}

test('convex side corners fillet the outer wall and preserve the sharp inner boundary', () => {
  const input = walls(
    [[0, 0], [20, 0], [20, 20], [0, 20]],
    [[2, 2], [18, 2], [18, 18], [2, 18]],
  )
  const output = roundedSideWallPoints(config(3), input, worldZ)
  const corner = output.filter(wall => wall.pt === 0)

  expect(corner).toHaveLength(5)
  expect(corner.some(wall => wall.bo.origin().distanceTo(new Vector(0, 0, 0)) < 1e-6)).toBe(false)
  for (const wall of corner) expect(distanceXY(wall.bo, [3, 3])).toBeCloseTo(3, 5)

  expect(corner.some(wall => wall.bi.origin().distanceTo(new Vector(2, 2, 0)) < 1e-6)).toBe(true)
  for (const wall of corner) {
    const inner = wall.bi.origin()
    expect(Math.min(Math.abs(inner.x - 2), Math.abs(inner.y - 2))).toBeLessThan(1e-6)
  }
})

test('concave side corners use the same radius on outer and inner walls', () => {
  const input = walls(
    [[0, 0], [20, 0], [20, 20], [10, 20], [10, 10], [0, 10]],
    [[2, 2], [18, 2], [18, 18], [12, 18], [12, 8], [2, 8]],
  )
  const output = roundedSideWallPoints(config(3), input, worldZ)
  const corner = output.filter(wall => wall.pt === 4)

  expect(corner).toHaveLength(5)
  expect(corner.some(wall => wall.bo.origin().distanceTo(new Vector(10, 10, 0)) < 1e-6)).toBe(false)
  expect(corner.some(wall => wall.bi.origin().distanceTo(new Vector(12, 8, 0)) < 1e-6)).toBe(false)
  for (const wall of corner) {
    expect(distanceXY(wall.bo, [7, 13])).toBeCloseTo(3, 5)
    expect(distanceXY(wall.bi, [9, 11])).toBeCloseTo(3, 5)
  }
})

test('side fillets shrink to fit short neighboring edges', () => {
  const input = walls(
    [[0, 0], [4, 0], [4, 4], [0, 4]],
    [[1, 1], [3, 1], [3, 3], [1, 3]],
  )
  const output = roundedSideWallPoints(config(3), input, worldZ)
  const first = output.find(wall => wall.pt === 0)!.bo.origin()

  expect(first.x).toBeCloseTo(0, 5)
  expect(first.y).toBeCloseTo(1.8, 5)
})

test('rounded and unrounded side points agree on how their shared edge joins', () => {
  const input = walls(
    [[0, 0], [10, 0], [20, 0], [20, 20], [0, 20]],
    [[2, 2], [10, 2], [18, 2], [18, 18], [2, 18]],
  )
  const output = roundedSideWallPoints(config(3), input, worldZ)

  // The middle point on the bottom edge is collinear, so it remains sharp
  // while its neighboring corners expand into fillet segments.
  expect(output.filter(wall => wall.pt === 1)).toHaveLength(1)
  for (let i = 0; i < output.length; i++) {
    expect(output[i].nRoundNext).toBe(output[(i + 1) % output.length].nRoundPrev)
  }
})

test('closed paths inset by the requested distance on every side', () => {
  const output = insetClosedPath([[0, 0], [20, 0], [20, 10], [0, 10]], 0.4)
  const xs = output.map(point => point[0])
  const ys = output.map(point => point[1])

  expect(Math.min(...xs)).toBeCloseTo(0.4)
  expect(Math.max(...xs)).toBeCloseTo(19.6)
  expect(Math.min(...ys)).toBeCloseTo(0.4)
  expect(Math.max(...ys)).toBeCloseTo(9.6)
})

test('closed path inset resolves a concave thumb-like corner', () => {
  const output = insetClosedPath([[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]], 0.4)

  expect(output).toContainEqual([3.6, 3.6])
  expect(output).toContainEqual([9.6, 3.6])
  expect(output).toContainEqual([3.6, 9.6])
})

test('closed path intersection keeps the narrowest region across all heights', () => {
  const wide = [[0, 0], [20, 0], [20, 10], [0, 10]] as [number, number][]
  const narrow = [[2, 1], [18, 1], [18, 9], [2, 9]] as [number, number][]
  const output = intersectClosedPaths([wide, narrow, wide])
  const xs = output.map(point => point[0])
  const ys = output.map(point => point[1])

  expect(Math.min(...xs)).toBe(2)
  expect(Math.max(...xs)).toBe(18)
  expect(Math.min(...ys)).toBe(1)
  expect(Math.max(...ys)).toBe(9)
})

test('inner wall intersection follows the taper above its vertical base', () => {
  const wall = walls(
    [[0, 0], [20, 0], [20, 20]],
    [[0, 0], [18, 2], [18, 18]],
  )[0]
  wall.bi = point([0, 0], 0)
  wall.mi = point([0, 0], 1)
  wall.ki = point([2, 0], 5)
  wall.ti = point([2, 0], 10)

  const intersection = innerWallPointAtZ(wall, worldZ, 3)
  expect(intersection.x).toBeCloseTo(1)
  expect(intersection.y).toBeCloseTo(0)
  expect(intersection.z).toBeCloseTo(3)
})

test('zero radius leaves wall points untouched', () => {
  const input = walls(
    [[0, 0], [20, 0], [20, 20], [0, 20]],
    [[2, 2], [18, 2], [18, 18], [2, 18]],
  )

  expect(roundedSideWallPoints(config(0), input, worldZ)).toBe(input)
})
