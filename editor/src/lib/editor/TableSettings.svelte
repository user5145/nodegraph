<script lang="ts">
import {
  type AlgorithmBlock,
  Interpolation,
  OutOfRangePolicy,
  type TableAxis,
  type TablePoint,
} from '$lib/editor/algorithmDefinition'
import Button from '$lib/ui/Button.svelte'
import Select from '$lib/ui/Select.svelte'
import Table from '$lib/ui/Table.svelte'
import NumberField from './NumberField.svelte'
import TableCurve from './TableCurve.svelte'

// A table's settings: its axes' units and bounds, how it reads between and beyond its points, and
// the points themselves. Bounds are inclusive and optional; the output axis bounds the result.
type Props = {
  block: AlgorithmBlock
}
let { block = $bindable() }: Props = $props()

type Column = {
  id: string
  label: string
}

const REMOVE = '__remove'
const table = $derived(block.type.kind === 'Axes' ? block.type : undefined)
const axisColumns: Column[] = [
  {
    id: 'axis',
    label: 'Axis',
  },
  {
    id: 'unit',
    label: 'Unit',
  },
  {
    id: 'min',
    label: 'Min',
  },
  {
    id: 'max',
    label: 'Max',
  },
]
const pointColumns = $derived<Column[]>(
  table === undefined
    ? []
    : [
        ...table.axes.map((axis) => ({
          id: axis.nameId.id,
          label:
            axis.nameId.id === table.outputAxis.id ? `${axis.nameId.id} (result)` : axis.nameId.id,
        })),
        {
          id: REMOVE,
          label: '',
        },
      ],
)
const pointRows = $derived(
  table?.points.map((point, index) => ({
    point,
    index,
  })) ?? [],
)
const oneInput = $derived(table !== undefined && table.axes.length === 2)

function coordOf(point: TablePoint, axisId: string) {
  return point.coord.find((value) => value.axisId.id === axisId)
}

function setCoord(point: TablePoint, axisId: string, value: number) {
  const coord = coordOf(point, axisId)
  if (coord) coord.value = value
  else
    point.coord.push({
      value,
      axisId: {
        id: axisId,
      },
    })
}

function addPoint() {
  if (table === undefined) return
  const last = table.points.at(-1)
  table.points.push({
    coord: table.axes.map((axis) => ({
      value:
        (last === undefined ? 0 : (coordOf(last, axis.nameId.id)?.value ?? 0)) +
        (axis.nameId.id === table.outputAxis.id ? 0 : 1),
      axisId: {
        id: axis.nameId.id,
      },
    })),
  })
}
</script>

{#if table}
  <div class="choices">
    <Select
      label="Between points"
      options={[
        { value: Interpolation.enum.Step, label: 'Step: a point holds up to its x' },
        { value: Interpolation.enum.Linear, label: 'Linear: straight lines' },
      ]}
      value={table.interpolation}
      onValueChange={(value) => (table.interpolation = value as Interpolation)}
    />
    <Select
      label="Beyond the bounds"
      options={[
        { value: OutOfRangePolicy.enum.Error, label: 'Out of range' },
        { value: OutOfRangePolicy.enum.Clamp, label: 'Clamp to the bound' },
        { value: OutOfRangePolicy.enum.Off, label: 'Ignore bounds' },
      ]}
      value={table.outOfRange}
      onValueChange={(value) => (table.outOfRange = value as OutOfRangePolicy)}
    />
  </div>

  {#snippet axisCell(axis: TableAxis, column: Column)}
    {#if column.id === 'axis'}
      <code>{axis.nameId.id}</code>
    {:else if column.id === 'unit'}
      <input value={axis.unitLabel} aria-label="Unit of {axis.nameId.id}" onchange={(event) => (axis.unitLabel = event.currentTarget.value)} />
    {:else if column.id === 'min'}
      <NumberField value={axis.clampMinValue} nullable label="Lowest {axis.nameId.id}" onchange={(value) => (axis.clampMinValue = value)} />
    {:else}
      <NumberField value={axis.clampMaxValue} nullable label="Highest {axis.nameId.id}" onchange={(value) => (axis.clampMaxValue = value)} />
    {/if}
  {/snippet}
  <Table caption="Axes of {block.name.id}" columns={axisColumns} rows={table.axes} rowKey={(axis) => axis.nameId.id} cell={axisCell} />

  {#snippet pointCell(row: { point: TablePoint; index: number }, column: Column)}
    {#if column.id === REMOVE}
      <Button type="button" variant="secondary" onclick={() => table.points.splice(row.index, 1)}>Remove</Button>
    {:else}
      <NumberField
        value={coordOf(row.point, column.id)?.value ?? null}
        label="Point {row.index + 1}, {column.id}"
        onchange={(value) => value !== null && setCoord(row.point, column.id, value)}
      />
    {/if}
  {/snippet}
  <Table caption="Points of {block.name.id}" columns={pointColumns} rows={pointRows} rowKey={(row) => String(row.index)} cell={pointCell} empty="No points yet." />
  <Button type="button" variant="secondary" onclick={addPoint}>Add point</Button>

  {#if oneInput}
    <TableCurve {table} />
  {/if}
{/if}

<style>
  .choices {
    display: grid;
    gap: 6px;
    margin-bottom: 6px;
  }
  input {
    width: 100%;
    height: 28px;
    padding: 0 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--bg);
    color: var(--text-h);
    font: inherit;
    font-size: 13px;
  }
  code {
    font-size: 12px;
  }
</style>
