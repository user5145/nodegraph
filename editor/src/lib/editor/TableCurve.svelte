<script lang="ts">
import type { TableKind, TablePoint } from '$lib/editor/algorithmDefinition'

// A one-input table drawn as its curve. STEP draws stairs (a point covers inputs up to and
// including its x), LINEAR straight lines between points.
type Props = {
  table: TableKind
}
let { table }: Props = $props()

const WIDTH = 220
const HEIGHT = 90
const PAD = 8

const input = $derived(table.axes.find((axis) => axis.nameId.id !== table.outputAxis.id))
const pairs = $derived(
  input === undefined
    ? []
    : table.points
        .map((point) => ({
          x: valueAt(point, input.nameId.id),
          y: valueAt(point, table.outputAxis.id),
        }))
        .filter((pair) => Number.isFinite(pair.x) && Number.isFinite(pair.y))
        .sort((a, b) => a.x - b.x),
)
const path = $derived(pathOf(pairs))

function valueAt(point: TablePoint, axisId: string): number {
  return point.coord.find((value) => value.axisId.id === axisId)?.value ?? Number.NaN
}

function pathOf(
  points: {
    x: number
    y: number
  }[],
): string {
  if (points.length < 2) return ''
  const xs = spanOf(points.map((p) => p.x))
  const ys = spanOf(points.map((p) => p.y))
  const sx = (x: number) => PAD + ((x - xs.min) / xs.size) * (WIDTH - 2 * PAD)
  const sy = (y: number) => HEIGHT - PAD - ((y - ys.min) / ys.size) * (HEIGHT - 2 * PAD)
  const [first, ...rest] = points
  const segments = rest.map((point, index) =>
    table.interpolation === 'STEP'
      ? `L${sx(points[index].x)},${sy(point.y)} L${sx(point.x)},${sy(point.y)}`
      : `L${sx(point.x)},${sy(point.y)}`,
  )
  return `M${sx(first.x)},${sy(first.y)} ${segments.join(' ')}`
}

function spanOf(values: number[]) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  return {
    min,
    size: max - min || 1,
  }
}
</script>

{#if path !== ''}
  <svg viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label="Curve of {table.outputAxis.id} by {input?.nameId.id}">
    <path d={path} />
  </svg>
{/if}

<style>
  svg {
    width: 100%;
    height: auto;
    margin-top: 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--code-bg);
  }
  path {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
  }
</style>
