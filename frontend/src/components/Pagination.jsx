import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Builds [0, '…', 4, 5, 6, '…', 19] style page lists around the current page. */
function pageWindow(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const pages = new Set([0, total - 1, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 0 && p < total).sort((a, b) => a - b);
  const result = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push('…');
    result.push(p);
  });
  return result;
}

/**
 * Page controls. `page` is zero-based (matching the API); the UI shows one-based numbers.
 */
export default function Pagination({ page, totalPages, totalElements, size, onPageChange, onSizeChange }) {
  if (totalElements === 0) return null;

  const from = page * size + 1;
  const to = Math.min((page + 1) * size, totalElements);

  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="pagination-info">
        {from}–{to} of {totalElements}
      </span>

      <div className="pagination-pages">
        <button type="button" className="btn btn-icon" onClick={() => onPageChange(page - 1)} disabled={page === 0} aria-label="Previous page">
          <ChevronLeft />
        </button>
        {pageWindow(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="pagination-gap">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              className={`btn btn-page${p === page ? ' active' : ''}`}
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
            >
              {p + 1}
            </button>
          )
        )}
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages - 1}
          aria-label="Next page"
        >
          <ChevronRight />
        </button>
      </div>

      <label className="page-size">
        <span>Per page</span>
        <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))}>
          {[5, 10, 20].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}
