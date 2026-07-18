<script lang="ts">
  import { T } from '@threlte/core'
  import { onDestroy } from 'svelte'
  import { BoxGeometry, EdgesGeometry } from 'three'

  export let points: [number, number, number][]

  let boxGeometry: BoxGeometry
  let edgesGeometry: EdgesGeometry

  $: {
    edgesGeometry?.dispose()
    boxGeometry?.dispose()

    const xs = points.map((point) => point[0])
    const ys = points.map((point) => point[1])
    const zs = [0, ...points.map((point) => point[2])]
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const minZ = Math.min(...zs)
    const maxZ = Math.max(...zs)

    boxGeometry = new BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ).translate(
      (minX + maxX) / 2,
      (minY + maxY) / 2,
      (minZ + maxZ) / 2
    )
    edgesGeometry = new EdgesGeometry(boxGeometry)
  }

  onDestroy(() => {
    edgesGeometry.dispose()
    boxGeometry.dispose()
  })
</script>

<T.Mesh geometry={boxGeometry} renderOrder={100}>
  <T.MeshBasicMaterial
    color={0xef4444}
    transparent
    opacity={0.12}
    depthWrite={false}
    depthTest={false}
  />
</T.Mesh>
<T.LineSegments geometry={edgesGeometry} renderOrder={101}>
  <T.LineBasicMaterial color={0xef4444} depthTest={false} />
</T.LineSegments>
