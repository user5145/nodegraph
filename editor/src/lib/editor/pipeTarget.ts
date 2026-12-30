import type { Attachment } from 'svelte/attachments'

/** The DOM event a dropped pipe sends to the port it lands on; its detail is the id to read. */
export const PIPE_DROP = 'pipedrop'

/**
 * Makes an element a port that pipes can land on: [connect] gets the id the port should read. The
 * canvas that drew the pipe dispatches the event, so each card writes only to its own block.
 */
export function pipeTarget(connect: (id: string) => void): Attachment<HTMLElement> {
  return (element) => {
    const listener = (event: Event) => connect((event as CustomEvent<string>).detail)
    element.addEventListener(PIPE_DROP, listener)
    return () => element.removeEventListener(PIPE_DROP, listener)
  }
}
