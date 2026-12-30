import { zoomIdentity } from 'd3-zoom'
import { describe, expect, it } from 'vitest'
import { clampedView } from './clampedView'
import { revealShift } from './revealShift'

// The canvas pan's arithmetic: how far the canvas may be panned, and how far it moves to show a card.

const VIEW: [
  [
    number,
    number,
  ],
  [
    number,
    number,
  ],
] = [
  [
    0,
    0,
  ],
  [
    800,
    600,
  ],
]
const canvasOf = (
  width: number,
  height: number,
): [
  [
    number,
    number,
  ],
  [
    number,
    number,
  ],
] => [
  [
    0,
    0,
  ],
  [
    width,
    height,
  ],
]

describe('clamped view', () => {
  it('given a canvas bigger than the window, when panned past its top-left, then it stops at its edge', () => {
    const view = clampedView(zoomIdentity.translate(120, 50), VIEW, canvasOf(2000, 1500))

    expect([
      view.x,
      view.y,
    ]).toEqual([
      0,
      0,
    ])
  })

  it('given a canvas bigger than the window, when panned past its bottom-right, then its far edge stays at the window edge', () => {
    const view = clampedView(zoomIdentity.translate(-5000, -5000), VIEW, canvasOf(2000, 1500))

    expect([
      view.x,
      view.y,
    ]).toEqual([
      800 - 2000,
      600 - 1500,
    ])
  })

  it('given a canvas at 50%, when panned, then its edges are reckoned at the size it is drawn', () => {
    const view = clampedView(
      zoomIdentity.translate(-5000, -5000).scale(0.5),
      VIEW,
      canvasOf(2000, 1500),
    )

    expect([
      view.x,
      view.y,
      view.k,
    ]).toEqual([
      800 - 1000,
      600 - 750,
      0.5,
    ])
  })

  it('given a canvas smaller than the window, when panned anywhere, then it stays at the top-left', () => {
    const view = clampedView(zoomIdentity.translate(300, -200), VIEW, canvasOf(400, 300))

    expect([
      view.x,
      view.y,
    ]).toEqual([
      0,
      0,
    ])
  })

  it('given a view within the canvas, when clamped, then it is the same view', () => {
    const within = zoomIdentity.translate(-100, -80)

    expect(clampedView(within, VIEW, canvasOf(2000, 1500))).toBe(within)
  })
})

describe('reveal shift', () => {
  const view = {
    left: 0,
    top: 0,
    right: 800,
    bottom: 600,
  }

  it('given a card in view, when revealed, then nothing moves', () => {
    expect(
      revealShift(
        {
          left: 100,
          top: 100,
          right: 340,
          bottom: 300,
        },
        view,
      ),
    ).toEqual({
      x: 0,
      y: 0,
    })
  })

  it('given a card past the bottom-right, when revealed, then the canvas moves up and left until it is in view with room around it', () => {
    expect(
      revealShift(
        {
          left: 900,
          top: 700,
          right: 1140,
          bottom: 800,
        },
        view,
      ),
    ).toEqual({
      x: 800 - 16 - 1140,
      y: 600 - 16 - 800,
    })
  })

  it('given a card past the top-left, when revealed, then the canvas moves down and right to show its top-left', () => {
    expect(
      revealShift(
        {
          left: -300,
          top: -50,
          right: -60,
          bottom: 100,
        },
        view,
      ),
    ).toEqual({
      x: 16 + 300,
      y: 16 + 50,
    })
  })

  it('given a card wider than the window, when revealed, then its left edge lines up with the window', () => {
    expect(
      revealShift(
        {
          left: 500,
          top: 100,
          right: 1500,
          bottom: 300,
        },
        view,
      ).x,
    ).toBe(16 - 500)
  })
})
