/**
 * Names one block across every canvas: the loop names down to its canvas, then its own name. Block
 * names are letters, digits and _, so '/' can't appear in one.
 */
export function blockKey(path: string[], name: string): string {
  return [
    ...path,
    name,
  ].join('/')
}
