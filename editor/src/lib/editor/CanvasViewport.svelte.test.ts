// @vitest-environment jsdom
import { type ComponentProps, createRawSnippet, flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ZoomedSelect from './__fixtures__/ZoomedSelect.svelte'
import CanvasViewport from './CanvasViewport.svelte'

// The viewport around a canvas: the wheel zooms, resetZoom puts it back at 100%, dragging the
// background (not a card) pans within the canvas's edges, and a press released in place is a
// plain click.

let target: HTMLElement
let component: {
  resetZoom: () => void
}
let clicks: Element[]
// As the page passes them: it binds zoom, so the viewport's zoom shows here.
let props: ComponentProps<typeof CanvasViewport>

beforeEach(async () => {
  target = document.createElement('div')
  document.body.appendChild(target)
  clicks = []
  const bound = $state<ComponentProps<typeof CanvasViewport>>({
    width: 400,
    height: 300,
    zoom: 1,
    onplainclick: (pressed: Element) => clicks.push(pressed),
    children: createRawSnippet(() => ({
      render: () => '<div data-pan-surface class="canvas"><p class="card">a card</p></div>',
    })),
  })
  props = bound
  component = mount(CanvasViewport, {
    target,
    props,
  })
  flushSync()
  // Svelte attaches wheel and pointer listeners a microtask after mounting.
  await tick()
})

afterEach(async () => {
  unmount(component)
  target.remove()
  // A wheel zoom ends once the wheel has been still for a moment; let it end before the next test.
  await new Promise((resolve) => setTimeout(resolve, 200))
})

const viewport = () => target.querySelector('.viewport') as HTMLElement
const content = () => target.querySelector('.content') as HTMLElement

describe('canvas viewport', () => {
  it('given 100%, when the wheel turns away from the user, then the canvas zooms in and the page does not scroll', () => {
    const wheel = new WheelEvent('wheel', {
      deltaY: -500,
      bubbles: true,
      cancelable: true,
    })

    viewport().dispatchEvent(wheel)
    flushSync()

    expect(wheel.defaultPrevented).toBe(true)
    expect(content().style.transform).toBe('translate(0px, 0px) scale(2)')
    expect(props.zoom).toBe(2)
  })

  it('given a zoomed canvas, when reset, then it is back at 100%', () => {
    viewport().dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: 500,
        bubbles: true,
        cancelable: true,
      }),
    )
    flushSync()
    expect(props.zoom).toBe(0.5)

    component.resetZoom()
    flushSync()

    expect(content().style.transform).toBe('translate(0px, 0px) scale(1)')
    expect(props.zoom).toBe(1)
  })

  it('given the canvas zoomed and panned, when shown, then the dots on the whole window follow it: spaced and sized by the zoom, shifted by the pan', () => {
    const background = target.querySelector('.canvas') as HTMLElement
    background.dispatchEvent(mouse('mousedown', 100, 100))
    background.dispatchEvent(mouse('mousemove', 60, 70))
    background.dispatchEvent(mouse('mouseup', 60, 70))

    viewport().dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: -500,
        bubbles: true,
        cancelable: true,
      }),
    )
    flushSync()

    const dots = (name: string) => viewport().style.getPropertyValue(name)
    const [x, y, zoom] = content()
      .style.transform.match(/-?[\d.]+/g)
      ?.map(Number) ?? [
      0,
      0,
      0,
    ]
    expect(zoom).toBe(2)
    expect([
      dots('--dot'),
      dots('--dots'),
      dots('--dots-x'),
      dots('--dots-y'),
    ]).toEqual([
      '2px',
      '40px',
      `${x}px`,
      `${y}px`,
    ])
  })

  it('given the canvas zoomed out, when shown, then the dots come closer but stay 1px, so they still show', () => {
    viewport().dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: 500,
        bubbles: true,
        cancelable: true,
      }),
    )
    flushSync()

    expect(props.zoom).toBe(0.5)
    expect([
      viewport().style.getPropertyValue('--dot'),
      viewport().style.getPropertyValue('--dots'),
    ]).toEqual([
      '1px',
      '10px',
    ])
  })

  it('given the mouse down on the background, when dragged, then the canvas follows the mouse', () => {
    const background = target.querySelector('.canvas') as HTMLElement

    background.dispatchEvent(mouse('mousedown', 100, 100))
    background.dispatchEvent(mouse('mousemove', 60, 70))
    background.dispatchEvent(mouse('mouseup', 60, 70))
    flushSync()

    expect(content().style.transform).toBe('translate(-40px, -30px) scale(1)')
  })

  it('given the canvas at its top-left, when the background is dragged further that way, then it stays at its edge', () => {
    const background = target.querySelector('.canvas') as HTMLElement

    background.dispatchEvent(mouse('mousedown', 100, 100))
    background.dispatchEvent(mouse('mousemove', 160, 150))
    background.dispatchEvent(mouse('mouseup', 160, 150))
    flushSync()

    expect(content().style.transform).toBe('translate(0px, 0px) scale(1)')
  })

  it('given the mouse down on a card, when dragged, then the canvas does not pan', () => {
    const card = target.querySelector('.card') as HTMLElement

    card.dispatchEvent(mouse('mousedown', 100, 100))
    card.dispatchEvent(mouse('mousemove', 60, 70))
    card.dispatchEvent(mouse('mouseup', 60, 70))
    flushSync()

    expect(content().style.transform).toBe('translate(0px, 0px) scale(1)')
  })

  it('given a dropdown on a canvas drawn at 50%, when it opens, then its list takes the zoom though it renders outside the canvas', async () => {
    const zoomed = document.createElement('div')
    document.body.appendChild(zoomed)
    const harness = mount(ZoomedSelect, {
      target: zoomed,
      props: {
        zoom: 0.5,
      },
    })
    flushSync()

    ;(zoomed.querySelector('.ui-select') as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
      }),
    )
    await tick()
    await tick()

    const list = document.querySelector('.ui-select__content') as HTMLElement
    expect(zoomed.contains(list)).toBe(false)
    expect(list.style.getPropertyValue('--ui-select-zoom')).toBe('0.5')
    unmount(harness)
    zoomed.remove()
  })

  it('given a press on a card, when released where it started, then it is a plain click on the card', () => {
    const card = target.querySelector('.card') as HTMLElement

    card.dispatchEvent(pointer('pointerdown', 100, 100))
    card.dispatchEvent(pointer('pointerup', 101, 101))

    expect(clicks).toEqual([
      card,
    ])
  })

  it('given a press on the background, when dragged to pan, then it is no plain click', () => {
    const background = target.querySelector('.canvas') as HTMLElement

    background.dispatchEvent(pointer('pointerdown', 100, 100))
    background.dispatchEvent(pointer('pointermove', 60, 70))
    background.dispatchEvent(pointer('pointerup', 60, 70))

    expect(clicks).toEqual([])
  })
})

/** A mouse event as the browser sends it: d3-zoom listens to mouse events, on the window once pressed. */
function mouse(type: string, clientX: number, clientY: number): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX,
    clientY,
  })
  // jsdom here refuses its window as the constructor's view; d3 reads it only to listen on it.
  Object.defineProperty(event, 'view', {
    value: document.defaultView,
  })
  return event
}

function pointer(type: string, clientX: number, clientY: number): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    pointerId: 1,
    pointerType: 'mouse',
    clientX,
    clientY,
  })
}
