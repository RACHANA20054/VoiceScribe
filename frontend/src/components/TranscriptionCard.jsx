import { useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, Copy, Download, Pencil, Trash2 } from 'lucide-react';

import { LANGUAGE_LABELS } from '../utils/languageDetector.js';
import { copyText, downloadTranscriptionAsTxt, formatDateTime, formatDuration, wasEdited } from '../utils/format.js';

const CLAMP_THRESHOLD = 280;

/** Wraps case-insensitive matches of `term` in <mark>. */
function Highlight({ text, term }) {
  if (!term) return text;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // With a capture group, split() puts the matches at odd indexes.
  return text.split(new RegExp(`(${escaped})`, 'gi')).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
}

export default function TranscriptionCard({ item, searchTerm, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = item.text.length > CLAMP_THRESHOLD;

  async function handleCopy() {
    try {
      await copyText(item.text);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy. Please copy manually.');
    }
  }

  function handleDownload() {
    downloadTranscriptionAsTxt(item);
    toast.success('Download started');
  }

  return (
    <article className="item">
      <header className="item-head">
        <div className="item-meta">
          <span className={`chip chip-${item.language}`}>{LANGUAGE_LABELS[item.language] ?? item.language}</span>
          <span className="meta">
            <Clock aria-hidden="true" />
            <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
          </span>
          {wasEdited(item) && <span className="meta" title={formatDateTime(item.updatedAt)}>edited</span>}
        </div>
        <span className="meta">
          #{item.id} · {item.wordCount} words
          {item.durationSeconds ? ` · ${formatDuration(item.durationSeconds)}` : ''}
        </span>
      </header>

      <p className={`item-text${isLong && !expanded ? ' clamped' : ''}`}>
        <Highlight text={item.text} term={searchTerm} />
      </p>
      {isLong && (
        <button type="button" className="link-btn" onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}

      <footer className="item-actions">
        <button type="button" className="btn btn-small" onClick={handleCopy}>
          <Copy /> Copy
        </button>
        <button type="button" className="btn btn-small" onClick={handleDownload}>
          <Download /> .txt
        </button>
        <button type="button" className="btn btn-small" onClick={() => onEdit(item.id)}>
          <Pencil /> Edit
        </button>
        <button type="button" className="btn btn-small btn-danger-ghost" onClick={() => onDelete(item)}>
          <Trash2 /> Delete
        </button>
      </footer>
    </article>
  );
}
