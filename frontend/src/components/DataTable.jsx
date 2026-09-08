import React from 'react'
import EmptyState from './EmptyState.jsx'

// Responsive table: real <table> on wider screens, stacked cards on mobile.
// columns: [{ key, label, render?: (row) => node, className? }]
//
// Issue 3 fix — the desktop table now owns its own bounded scroll region
// (capped at `maxHeight`, default 70% of the viewport) instead of growing
// the whole page: a long list previously had no height cap at all, so the
// entire page scrolled and carried the page header/filters/toolbar above
// it out of view along with the rows. Capping height here means the page
// itself rarely needs to scroll at all — nothing above the table moves —
// and the table's own `<thead>` stays pinned (`sticky top-0`) while its
// rows scroll underneath it. A short list that never reaches `maxHeight`
// looks and behaves exactly as before (no empty space is forced). Mobile's
// stacked-card view is left unbounded/naturally-scrolling, unchanged.
export default function DataTable({ columns, rows, keyField = 'id', emptyTitle = 'Nothing here yet', emptyDescription, onRowClick, maxHeight = '70vh' }) {
  if (!rows.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <div className="bg-surface border border-borderc rounded-xl overflow-hidden shadow-card">
      {/* Desktop / tablet table */}
      <div className="hidden md:block overflow-auto" style={{ maxHeight }}>
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-base">
            <tr className="border-b border-borderc text-left">
              {columns.map(c => (
                <th key={c.key} className="px-4 py-3 font-medium text-muted text-xs uppercase tracking-wide whitespace-nowrap">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr
                key={row[keyField]}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={"border-b border-borderc last:border-0 " + (onRowClick ? 'cursor-pointer hover:bg-base/70' : '')}
              >
                {columns.map(c => (
                  <td key={c.key} className={"px-4 py-3 align-middle " + (c.className || '')}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards */}
      <div className="md:hidden divide-y divide-borderc">
        {rows.map(row => (
          <div
            key={row[keyField]}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={"p-4 flex flex-col gap-2 " + (onRowClick ? 'cursor-pointer active:bg-base/70' : '')}
          >
            {columns.map(c => (
              <div key={c.key} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-xs font-medium text-muted uppercase tracking-wide">{c.label}</span>
                <span className="text-right">{c.render ? c.render(row) : row[c.key]}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
