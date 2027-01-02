<script lang="ts">
import type { BuildProblem } from '$lib/lambda/buildProblem'

// Stands in for CodeEditor in component tests: jsdom can't run Monaco. Same props; the text is a
// plain textarea, and the marked problems are counted on it.
type Props = {
  value: string
  problems: BuildProblem[]
  label: string
}
let { value = $bindable(), problems, label }: Props = $props()
</script>

<textarea aria-label={label} data-marked={problems.filter((problem) => problem.range).length} bind:value></textarea>
