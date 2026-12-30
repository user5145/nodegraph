import { getContext, setContext } from 'svelte'

const KEY = Symbol('popup zoom')

/**
 * Lets popups opened inside the calling component (a Select's list) take [zoom]. bits-ui renders
 * them at the end of the page, outside any CSS scale, so they would otherwise show at 100%.
 */
export function providePopupZoom(zoom: () => number) {
  setContext(KEY, zoom)
}

/** The zoom popups opened here take: 1 outside any zoomed area. Call while the component sets up. */
export function popupZoomOf(): () => number {
  return getContext<(() => number) | undefined>(KEY) ?? (() => 1)
}
