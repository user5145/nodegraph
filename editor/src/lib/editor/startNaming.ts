import { revealBlock } from './revealBlock'

/**
 * Brings the card of the block [key] into view and opens its name for editing, as pressing its
 * name would. Its name button carries data-rename with the block key.
 */
export function startNaming(key: string) {
  revealBlock(key)
  document.querySelector<HTMLElement>(`[data-rename="${CSS.escape(key)}"]`)?.click()
}
