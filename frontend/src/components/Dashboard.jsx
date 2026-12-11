import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';

import { deleteTranscription, listTranscriptions } from '../api/transcriptionApi.js';
import useDebounce from '../hooks/useDebounce.js';
import SearchBar from './SearchBar.jsx';
import Pagination from './Pagination.jsx';
import TranscriptionCard from './TranscriptionCard.jsx';
import EditModal from './EditModal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

/**
 * History dashboard: search, filter, paginate, edit and delete transcriptions.
 * `refreshKey` changes whenever a new transcription is saved, which reloads page 1.
 */
export default function Dashboard({ refreshKey }) {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(5);
  const [reloadTick, setReloadTick] = useState(0);

  const [data, setData] = useState(null); // PageResponse from the API
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Wait until the user stops typing before calling the API.
  const debouncedQuery = useDebounce(query.trim(), 400);

  // A freshly saved transcription is the newest, so jump back to the first page.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setPage(0);
  }, [refreshKey]);

  // Fetch whenever any input of the query changes. Older in-flight requests are cancelled
  // so a slow earlier response can never overwrite a newer one.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    listTranscriptions({ page, size, search: debouncedQuery, language }, controller.signal)
      .then((result) => {
        setData(result);
        setLoading(false);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(err.message || 'Could not load transcriptions.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [page, size, debouncedQuery, language, refreshKey, reloadTick]);

  const reload = useCallback(() => setReloadTick((t) => t + 1), []);

  function handleQueryChange(value) {
    setQuery(value);
    setPage(0);
  }

  function handleLanguageChange(value) {
    setLanguage(value);
    setPage(0);
  }

  function handleSizeChange(value) {
    setSize(value);
    setPage(0);
  }

  /** Replace the edited row in place - no refetch needed. */
  function handleUpdated(updated) {
    setData((current) =>
      current ? { ...current, content: current.content.map((row) => (row.id === updated.id ? updated : row)) } : current
    );
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      await deleteTranscription(deleteTarget.id);
      toast.success('Transcription deleted');
      setDeleteTarget(null);
      // If that was the last item on a later page, step back one page.
      if (data.content.length === 1 && page > 0) setPage(page - 1);
      else reload();
    } catch (err) {
      toast.error(err.message || 'Could not delete the transcription.');
    } finally {
      setDeleting(false);
    }
  }

  const items = data?.content ?? [];
  const hasFilters = Boolean(debouncedQuery || language);

  return (
    <section className="card" aria-labelledby="history-title">
      <div className="card-head">
        <h2 id="history-title">
          History {data && <span className="count">{data.totalElements}</span>}
        </h2>
        <button type="button" className="btn btn-small" onClick={reload} disabled={loading}>
          <RefreshCw className={loading ? 'spin' : ''} /> Refresh
        </button>
      </div>

      <SearchBar query={query} onQueryChange={handleQueryChange} language={language} onLanguageChange={handleLanguageChange} />

      {error && (
        <div className="notice notice-error" role="alert">
          {error}{' '}
          <button type="button" className="link-btn" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {loading && !data && <p className="muted center">Loading transcriptions…</p>}

      {!error && data && items.length === 0 && (
        <div className="empty">
          <p>{hasFilters ? 'No transcriptions match your search.' : 'No transcriptions yet.'}</p>
          <p className="muted small">
            {hasFilters ? 'Try a different keyword or clear the filters.' : 'Record something above and save it to see it here.'}
          </p>
        </div>
      )}

      <div className={`items${loading && data ? ' is-loading' : ''}`}>
        {items.map((item) => (
          <TranscriptionCard key={item.id} item={item} searchTerm={debouncedQuery} onEdit={setEditingId} onDelete={setDeleteTarget} />
        ))}
      </div>

      {data && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          totalElements={data.totalElements}
          size={size}
          onPageChange={setPage}
          onSizeChange={handleSizeChange}
        />
      )}

      {editingId !== null && <EditModal id={editingId} onClose={() => setEditingId(null)} onUpdated={handleUpdated} />}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete transcription?"
          message={`Transcription #${deleteTarget.id} will be permanently removed. This cannot be undone.`}
          confirmLabel="Delete"
          busy={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </section>
  );
}
