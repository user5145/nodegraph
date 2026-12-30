<script lang="ts" generics="Row">
import type { Snippet } from 'svelte'

// The app's data table: pages hand it columns and rows and draw each cell with a snippet. Raw
// table elements are banned outside src/lib/ui/ (scripts/check-html-elements.js) so every table
// stays consistent and phone-ready: below 600px each row stacks, its cells labelled by column.
type Column = {
  id: string
  label: string
}
type Props = {
  /** Names the table for screen readers; not shown. */
  caption: string
  columns: Column[]
  rows: Row[]
  rowKey: (row: Row) => string
  cell: Snippet<
    [
      Row,
      Column,
    ]
  >
  /** Extra class per row, e.g. to mark some rows. */
  rowClass?: (row: Row) => string
  empty?: string
}
let {
  caption,
  columns,
  rows,
  rowKey,
  cell,
  rowClass,
  empty = 'Nothing here yet.',
}: Props = $props()
</script>

<div class="table">
  <table>
    <caption>{caption}</caption>
    <thead>
      <tr>
        {#each columns as column (column.id)}
          <th scope="col">{column.label}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each rows as row (rowKey(row))}
        <tr class={rowClass?.(row) ?? ''}>
          {#each columns as column (column.id)}
            <td data-label={column.label}>{@render cell(row, column)}</td>
          {/each}
        </tr>
      {:else}
        <tr>
          <td class="empty" colspan={columns.length}>{empty}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .table {
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  caption {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  th {
    padding: 0.6rem 0.75rem;
    border-bottom: 1px solid var(--border);
    color: var(--text);
    font-size: 14px;
    font-weight: 500;
    text-align: start;
  }
  td {
    padding: 0.75rem;
    border-bottom: 1px solid var(--border);
    color: var(--text-h);
    vertical-align: top;
  }
  .empty {
    color: var(--text);
  }
  @media (max-width: 600px) {
    thead {
      display: none;
    }
    tr {
      display: grid;
      padding-block: 0.5rem;
      border-bottom: 1px solid var(--border);
    }
    td {
      display: grid;
      grid-template-columns: 7.5rem minmax(0, 1fr);
      gap: 0.5rem;
      padding: 0.2rem 0;
      border: 0;
    }
    td::before {
      content: attr(data-label);
      color: var(--text);
      font-size: 13px;
    }
    .empty::before {
      content: none;
    }
  }
</style>
