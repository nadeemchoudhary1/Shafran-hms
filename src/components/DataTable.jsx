import React from 'react'
import EmptyState from './EmptyState.jsx'

// Responsive table: real <table> on wider screens, stacked cards on mobile.
// columns: [{ key, label, render?: (row) => node, className? }]
export default function DataTable({ columns, rows, keyField = 'id', emptyTitle = 'Nothing here yet', emptyDescription, onRowClick }) {
  if (!rows.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <div className="bg-surface border border-borderc rounded-xl overflow-hidden shadow-card">
      {/* Desktop / tablet table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-borderc bg-base/60 text-left">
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
