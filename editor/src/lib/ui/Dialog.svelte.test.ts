// @vitest-environment jsdom
import { type ComponentProps, createRawSnippet, flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import Dialog from './Dialog.svelte'

// Rendering tests for the ui/Dialog wrapper. The panel is PORTALLED to the body, so assertions
// query `document` rather than the mount target — that is the behaviour that keeps a modal from
// being clipped by an overflow-hidden parent, and it is worth pinning.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

const body = (text: string) =>
  createRawSnippet(() => ({
    render: () => `<p>${text}</p>`,
  }))

// Typed from the component itself: `title` is required, so a loose record is rejected.
function render(props: ComponentProps<typeof Dialog>) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(Dialog, {
    target,
    props,
  })
  flushSync()
  return target
}

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

describe('ui/Dialog', () => {
  it('renders nothing while closed', () => {
    render({
      title: 'Block settings',
    })
    expect(document.querySelector('.ui-dialog__panel')).toBeNull()
    expect(document.querySelector('.ui-dialog__overlay')).toBeNull()
  })

  it('shows panel, overlay and title when open', () => {
    render({
      title: 'Block settings',
      open: true,
    })
    expect(document.querySelector('.ui-dialog__overlay')).not.toBeNull()
    expect(document.querySelector('.ui-dialog__title')?.textContent?.trim()).toBe('Block settings')
  })

  it('portals the panel out of the mount target', () => {
    const el = render({
      title: 'Block settings',
      open: true,
    })
    // Present in the document, absent from our own subtree — that IS the portal.
    expect(document.querySelector('.ui-dialog__panel')).not.toBeNull()
    expect(el.querySelector('.ui-dialog__panel')).toBeNull()
  })

  it('renders description, body and footer snippets when given', () => {
    render({
      title: 'Block settings',
      description: 'Tune the model',
      open: true,
      children: body('the body'),
      footer: body('the footer'),
    })

    expect(document.querySelector('.ui-dialog__description')?.textContent?.trim()).toBe(
      'Tune the model',
    )
    expect(document.querySelector('.ui-dialog__body')?.textContent).toContain('the body')
    expect(document.querySelector('.ui-dialog__footer')?.textContent).toContain('the footer')
  })

  it('keeps a hidden title in the accessibility tree rather than dropping it', () => {
    render({
      title: 'Block settings',
      titleHidden: true,
      open: true,
    })
    const heading = document.querySelector('.ui-dialog__title')
    // Still rendered and still named — only visually clipped.
    expect(heading?.textContent?.trim()).toBe('Block settings')
    expect(heading?.classList.contains('ui-dialog__title--hidden')).toBe(true)
  })

  it('labels the dialog with its title for screen readers', () => {
    render({
      title: 'Block settings',
      open: true,
    })
    const panel = document.querySelector('.ui-dialog__panel')
    const titleId = document.querySelector('.ui-dialog__title')?.getAttribute('id')
    // bits-ui wires aria-labelledby from the Title — the reason `title` is a required prop.
    expect(titleId).toBeTruthy()
    expect(panel?.getAttribute('aria-labelledby')).toBe(titleId)
  })

  it('renders the trigger only when one is supplied', () => {
    const el = render({
      title: 'Block settings',
      trigger: body('Open'),
    })
    expect(el.querySelector('.ui-dialog__trigger')?.textContent).toContain('Open')

    unmount(component as Record<string, unknown>)
    component = undefined
    target?.remove()

    const without = render({
      title: 'Block settings',
    })
    expect(without.querySelector('.ui-dialog__trigger')).toBeNull()
  })
})
