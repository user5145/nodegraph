<script lang="ts">
import Button from '$lib/ui/Button.svelte'

// The Run button, with how the last run went, and a checkbox to run again 3 seconds after the last
// change: each change restarts the wait, so of changes coming in quick succession only the last counts.
type Props = {
  running: boolean
  /** The last run was of the definition and mock values as they are now. */
  upToDate: boolean
  /** Values from a run before a change are on the cards. */
  stale: boolean
  status: string
  /** The definition and mock values as they are; each change restarts the wait. */
  input: string
  onrun: () => void
}
let { running, upToDate, stale, status, input, onrun }: Props = $props()

const AUTO_RUN_DELAY_MS = 3000

let autoRun = $state(false)

$effect(() => {
  // read so that every change, not only the first, restarts the wait
  void input
  if (!autoRun || upToDate) return
  const timer = setTimeout(onrun, AUTO_RUN_DELAY_MS)
  return () => clearTimeout(timer)
})
</script>

<section class="run" aria-label="Run">
  <Button type="button" disabled={running} onclick={onrun}>Run</Button>
  <label class="auto">
    <input type="checkbox" bind:checked={autoRun} />
    Run again 3 s after a change
  </label>
  <p class="state" class:stale role="status" aria-live="polite">{status}</p>
</section>

<style>
  .run {
    display: grid;
    gap: 6px;
    justify-items: start;
  }
  .auto {
    display: flex;
    gap: 6px;
    align-items: center;
    font-size: 13px;
  }
  .state {
    margin: 0;
    font-size: 13px;
    white-space: pre-wrap;
  }
  .state.stale {
    opacity: 0.5;
  }
</style>
