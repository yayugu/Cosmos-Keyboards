import { boundingBox, boundingSize } from '$lib/loaders/geometry'
import * as THREE from 'three'

export function rectangle(x: number, y: number, size = 1) {
  const shape = new THREE.Shape()
  shape.moveTo(x - size, y - size)
  shape.lineTo(x - size, y + size)
  shape.lineTo(x + size, y + size)
  shape.lineTo(x + size, y - size)
  return new THREE.ShapeGeometry(shape)
}

export function drawWall(wallPts: [number, number][]) {
  const shape = new THREE.Shape()
  shape.moveTo(wallPts[0][0], wallPts[0][1])
  for (const p of wallPts) {
    shape.lineTo(p[0], p[1])
  }
  shape.lineTo(wallPts[0][0], wallPts[0][1])
  return new THREE.ShapeGeometry(shape)
}

export function drawPath(wallPts: [number, number][], width = 0.2) {
  const shapes: THREE.Shape[] = []
  for (let i = 0; i < wallPts.length - 1; i++) {
    const p0 = wallPts[i]
    const p1 = wallPts[i + 1]
    const shape = new THREE.Shape()

    let normal = [p0[1] - p1[1], p1[0] - p0[0]]
    const len = Math.sqrt(normal[0] * normal[0] + normal[1] * normal[1])
    normal = [normal[0] / len * width, normal[1] / len * width]
    shape.moveTo(p0[0] + normal[0], p0[1] + normal[1])
    shape.lineTo(p1[0] + normal[0], p1[1] + normal[1])
    shape.lineTo(p1[0] - normal[0], p1[1] - normal[1])
    shape.lineTo(p0[0] - normal[0], p0[1] - normal[1])
    shapes.push(shape)
  }

  return new THREE.ShapeGeometry(shapes)
}

export function drawLinedWall(wallPts: [number, number][], width = 0.2) {
  const shapes = wallPts.map((p0, i) => {
    const p1 = wallPts[(i + 1) % wallPts.length]
    const shape = new THREE.Shape()

    let normal = [p0[1] - p1[1], p1[0] - p0[0]]
    const len = Math.sqrt(normal[0] * normal[0] + normal[1] * normal[1])
    normal = [normal[0] / len * width, normal[1] / len * width]
    shape.moveTo(p0[0] + normal[0], p0[1] + normal[1])
    shape.lineTo(p1[0] + normal[0], p1[1] + normal[1])
    shape.lineTo(p1[0] - normal[0], p1[1] - normal[1])
    shape.lineTo(p0[0] - normal[0], p0[1] - normal[1])
    return shape
  })

  return new THREE.ShapeGeometry(shapes)
}

export function drawRectangle(x: number, y: number, w: number, h: number) {
  const shape = new THREE.Shape()
  shape.moveTo(x, y)
  shape.lineTo(x + w, y)
  shape.lineTo(x + w, y + h)
  shape.lineTo(x, y + h)
  return new THREE.ShapeGeometry(shape)
}

export function drawLinedRectangle(x: number, y: number, w: number, h: number, width = 0.2) {
  const shape = new THREE.Shape()
  shape.moveTo(x - width, y - width)
  shape.lineTo(x + w + width, y - width)
  shape.lineTo(x + w + width, y + h + width)
  shape.lineTo(x - width, y + h + width)

  const hole = new THREE.Path()
  hole.moveTo(x + width, y + width)
  hole.lineTo(x + w - width, y + width)
  hole.lineTo(x + w - width, y + h - width)
  hole.lineTo(x + width, y + h - width)
  shape.holes = [hole]
  return new THREE.ShapeGeometry(shape)
}

export function drawLinedRectangleOutside(x: number, y: number, w: number, h: number, width = 0.2) {
  const shape = new THREE.Shape()
  shape.moveTo(x - width, y - width)
  shape.lineTo(x + w + width, y - width)
  shape.lineTo(x + w + width, y + h + width)
  shape.lineTo(x - width, y + h + width)

  const hole = new THREE.Path()
  hole.moveTo(x, y)
  hole.lineTo(x + w, y)
  hole.lineTo(x + w, y + h)
  hole.lineTo(x, y + h)
  shape.holes = [hole]
  return new THREE.ShapeGeometry(shape)
}

export function drawLinedCircleOutside(x: number, y: number, r: number, width = 0.2) {
  const shape = new THREE.Shape()
  shape.absarc(x, y, r + width, 0, 2 * Math.PI)

  const hole = new THREE.Path()
  hole.absarc(x, y, r, 0, 2 * Math.PI)
  shape.holes = [hole]
  return new THREE.ShapeGeometry(shape, 24)
}

export function makeBox(cx: number, cy: number, cz: number, w: number, h: number, d: number) {
  return new THREE.BoxGeometry(w, h, d).translate(cx, cy, cz)
}

type Full<T> = { left?: T; right?: T; unibody?: T }

const SEPARATION = 20
export function fullSizes(geo: Full<THREE.BufferGeometry[]>) {
  if (geo.unibody) {
    const size = boundingSize(geo.unibody.map((g) => g))
    return { left: size, both: size, right: size }
  } else {
    const leftBox = boundingBox(
      geo.left!.map((x) => ({ mesh: x, matrix: new THREE.Matrix4().makeScale(-1, 1, 1) })),
    )
    const rightBox = boundingBox(geo.right!.map((g) => g))
    const leftSize = leftBox.getSize(new THREE.Vector3())
    const rightSize = rightBox.getSize(new THREE.Vector3())
    const bothSize = leftBox.union(rightBox).getSize(new THREE.Vector3())
    bothSize.x += SEPARATION - (rightBox.min.x - leftBox.max.x)
    return { left: leftSize, both: bothSize, right: rightSize }
  }
}
