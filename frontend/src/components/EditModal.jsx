import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Wand2 } from 'lucide-react';

import Modal from './Modal.jsx';
import { getTranscription, updateTranscription } from '../api/transcriptionApi.js';
import { detectLanguage } from '../utils/languageDetector.js';
import { formatDateTime } from '../utils/format.js';

const MAX_LENGTH = 20000;

/**
 * Loads one transcription (GET /{id}) and lets the user change its text / language (PUT /{id}).
 */
export default function EditModal({ id, onClose, onUpdated }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [record, setRecord] = useState(null);
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('en');
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let cancelled = false;
    getTranscription(id)
      .then((data) => {
        if (cancelled) return;
        setRecord(data);
        setText(data.text);
        setLanguage(data.language);
      })
      .catch((err) => !cancelled && setLoadError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  function validate() {
    const errors = {};
    if (!text.trim()) errors.text = 'Transcription text must not be blank';
    else if (text.length > MAX_LENGTH) errors.text = `Transcription text must be at most ${MAX_LENGTH} characters`;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const updated = await updateTranscription(id, { text: text.trim(), language });
      toast.success('Transcription updated');
      onUpdated(updated);
      onClose();
    } catch (err) {
      // Show server-side validation messages next to the field when available.
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      toast.error(err.message || 'Could not update the transcription.');
    } finally {
      setSaving(false);
    }
  }

  const unchanged = record && text.trim() === record.text && language === record.language;

  return (
    <Modal
      title={`Edit transcription #${id}`}
      onClose={saving ? () => {} : onClose}
      labelledBy="edit-title"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="edit-form" className="btn btn-primary" disabled={saving || loading || Boolean(loadError) || unchanged}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      {loading && <p className="muted">Loading…</p>}
      {loadError && (
        <div className="notice notice-error" role="alert">
          {loadError}
        </div>
      )}
      {record && (
        <form id="edit-form" onSubmit={handleSubmit} noValidate>
          <p className="muted small">Created {formatDateTime(record.createdAt)}</p>

          <label className="field">
            <span className="field-label">Text</span>
            <textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={Boolean(fieldErrors.text)}
              autoFocus
            />
            {fieldErrors.text && <span className="field-error">{fieldErrors.text}</span>}
          </label>

          <div className="controls-row">
            <label className="field">
              <span className="field-label">Language</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="hinglish">Hinglish</option>
              </select>
              {fieldErrors.language && <span className="field-error">{fieldErrors.language}</span>}
            </label>
            <button type="button" className="btn btn-small" onClick={() => setLanguage(detectLanguage(text))}>
              <Wand2 /> Auto-detect
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
