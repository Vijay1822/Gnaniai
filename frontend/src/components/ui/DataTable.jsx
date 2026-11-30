import React, { useState, useMemo } from 'react';
import { Search, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';

export default function DataTable({
  columns = [],
  data = [],
  keyField = '_id',
  searchPlaceholder = 'Search records...',
  searchKeys = [],
  defaultSortField = null,
  defaultSortAsc = true,
  pageSize = 10,
  emptyTitle = 'No records found',
  emptySubtitle = 'Try adjusting your search or filters.',
  toolbarAction = null,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState(defaultSortField);
  const [sortAsc, setSortAsc] = useState(defaultSortAsc);
  const [currentPage, setCurrentPage] = useState(1);

  // Filter
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const term = searchTerm.toLowerCase().trim();
    return data.filter((row) => {
      if (searchKeys.length > 0) {
        return searchKeys.some((k) => String(row[k] || '').toLowerCase().includes(term));
      }
      return Object.values(row).some((val) => String(val || '').toLowerCase().includes(term));
    });
  }, [data, searchTerm, searchKeys]);

  // Sort
  const sortedData = useMemo(() => {
    if (!sortField) return filteredData;
    return [...filteredData].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortAsc ? valA - valB : valB - valA;
      }
      return sortAsc
        ? String(valA || '').localeCompare(String(valB || ''))
        : String(valB || '').localeCompare(String(valA || ''));
    });
  }, [filteredData, sortField, sortAsc]);

  // Paginate
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="ss-card" style={{ overflow: 'hidden' }}>
      {/* Table Toolbar */}
      <div
        style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--ss-cream-200)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', width: '280px', maxWidth: '100%' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--ss-text-muted)' }}
          />
          <input
            type="text"
            className="ss-input"
            style={{ paddingLeft: '36px', height: '38px', fontSize: '13px' }}
            placeholder={searchPlaceholder}
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        {toolbarAction && <div>{toolbarAction}</div>}
      </div>

      {/* Table Element */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: 'var(--ss-cream-100)', borderBottom: '1px solid var(--ss-cream-300)' }}>
              {columns.map((col) => (
                <th
                  key={col.key || col.label}
                  style={{
                    padding: '12px 18px',
                    fontWeight: 700,
                    color: 'var(--ss-text-secondary)',
                    letterSpacing: '0.3px',
                    cursor: col.sortable ? 'pointer' : 'default',
                    userSelect: 'none',
                    textAlign: col.align || 'left',
                    width: col.width || 'auto',
                  }}
                  onClick={() => col.sortable && handleSort(col.key)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: col.align === 'right' ? 'flex-end' : 'flex-start' }}>
                    <span>{col.label}</span>
                    {col.sortable && sortField === col.key && (
                      sortAsc ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {paginatedData.length > 0 ? (
              paginatedData.map((row, idx) => (
                <tr
                  key={row[keyField] || idx}
                  style={{
                    borderBottom: '1px solid var(--ss-cream-200)',
                    transition: 'background 0.15s ease',
                  }}
                  className="ss-table-row"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key || col.label}
                      style={{
                        padding: '14px 18px',
                        color: 'var(--ss-text-primary)',
                        textAlign: col.align || 'left',
                      }}
                    >
                      {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length}>
                  <div className="ss-empty-state">
                    <div className="ss-empty-icon">
                      <Inbox size={22} />
                    </div>
                    <div className="ss-empty-title">{emptyTitle}</div>
                    <div className="ss-empty-desc">{emptySubtitle}</div>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--ss-cream-200)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12.5px',
            color: 'var(--ss-text-secondary)',
          }}
        >
          <span>
            Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sortedData.length)} of {sortedData.length} records
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="ss-btn ss-btn-secondary ss-btn-sm"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <span style={{ fontWeight: 700, padding: '0 6px' }}>
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              className="ss-btn ss-btn-secondary ss-btn-sm"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
