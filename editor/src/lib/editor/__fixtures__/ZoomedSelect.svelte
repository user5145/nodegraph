<script lang="ts">
import Select from '$lib/ui/Select.svelte'
import CanvasViewport from '../CanvasViewport.svelte'

// TEST ONLY: a dropdown on a canvas drawn at [zoom].
let {
  zoom,
}: {
  zoom: number
} = $props()
</script>

<CanvasViewport width={400} height={300} {zoom}>
  <Select label="Source" options={[{ value: 'a', label: 'a' }, { value: 'b', label: 'b' }]} value="a" />
</CanvasViewport>
