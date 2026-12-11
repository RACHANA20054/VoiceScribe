import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Eraser, Mic, Save, Square } from 'lucide-react';

import useSpeechRecognition from '../hooks/useSpeechRecognition.js';
import { createTranscription } from '../api/transcriptionApi.js';
import { detectLanguage, LANGUAGE_LABELS } from '../utils/languageDetector.js';
import { copyText, formatDuration } from '../utils/format.js';
import StatusBadge from './StatusBadge.jsx';

const MAX_LENGTH = 20000; // keep in sync with @Size on TranscriptionRequest

/**
 * Hinglish uses the English (India) engine: it writes Hindi words in Roman script,
 * which is the most natural output for mixed speech. Pick Hindi for Devanagari output.
 */
const SPEECH_LANGUAGES = [
  { value: 'en', label: 'English', recognitionLang: 'en-IN', hint: 'Recognises English with an Indian accent.' },
  { value: 'hi', label: 'Hindi (हिन्दी)', recognitionLang: 'hi-IN', hint: 'Transcribes Hindi speech in Devanagari script.' },
  {
    value: 'hinglish',
    label: 'Hinglish (Hindi + English)',
    recognitionLang: 'en-IN',
    hint: 'Mixed Hindi and English, written in Roman script (e.g. "mujhe kal meeting attend karni hai").',
  },
];

function recordingBadge(status) {
  switch (status) {
    case 'listening':
      return { tone: 'danger', label: 'Recording', pulse: true };
    case 'starting':
      return { tone: 'warning', label: 'Starting…', pulse: true };
    case 'processing':
      return { tone: 'warning', label: 'Stopping…' };
    case 'error':
      return { tone: 'danger', label: 'Error' };
    default:
      return { tone: 'neutral', label: 'Idle' };
  }
}

function transcriptionBadge({ status, saving, isSaved, hasText, hasInterim }) {
  if (saving) return { tone: 'warning', label: 'Saving…', pulse: true };
  if (status === 'error') return { tone: 'danger', label: 'Failed' };
  if (status === 'listening' || status === 'starting') {
    if (hasInterim) return { tone: 'info', label: 'Transcribing…', pulse: true };
    return { tone: 'info', label: hasText ? 'Listening…' : 'Waiting for speech…', pulse: true };
  }
  if (status === 'processing') return { tone: 'warning', label: 'Finalising…' };
  if (isSaved) return { tone: 'success', label: 'Saved' };
  if (hasText) return { tone: 'info', label: 'Ready to save' };
  return { tone: 'neutral', label: 'No transcript yet' };
}

/**
 * Microphone capture + live transcript + save.
 * @param {{ onSaved: (saved: object) => void }} props
 */
export default function SpeechRecognition({ onSaved }) {
  const [languageChoice, setLanguageChoice] = useState('hinglish');
  const [autoSave, setAutoSave] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedText, setSavedText] = useState(''); // text of the last successful save

  const option = SPEECH_LANGUAGES.find((l) => l.value === languageChoice);
  const { supported, status, isRecording, finalText, interimText, error, elapsed, start, stop, reset, setText } =
    useSpeechRecognition(option.recognitionLang);

  const fullText = `${finalText}${interimText ? ` ${interimText}` : ''}`.trim();
  const detected = fullText ? detectLanguage(fullText) : null;
  const isSaved = Boolean(fullText) && fullText === savedText;
  const busy = isRecording || status === 'processing';

  async function handleSave() {
    const text = fullText;
    if (!text) {
      toast.error('There is nothing to save yet.');
      return;
    }
    if (text.length > MAX_LENGTH) {
      toast.error(`Transcript is too long (max ${MAX_LENGTH} characters).`);
      return;
    }
    setSaving(true);
    try {
      const saved = await createTranscription({
        text,
        language: detectLanguage(text),
        durationSeconds: elapsed,
      });
      setSavedText(text);
      toast.success('Transcription saved');
      onSaved?.(saved);
    } catch (err) {
      toast.error(err.message || 'Could not save the transcription.');
    } finally {
      setSaving(false);
    }
  }

  // Optional auto-save: fires once when a recording finishes (processing -> idle).
  const previousStatus = useRef(status);
  useEffect(() => {
    const previous = previousStatus.current;
    previousStatus.current = status;
    if (autoSave && previous === 'processing' && status === 'idle' && fullText && !saving) {
      handleSave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function handleCopy() {
    try {
      await copyText(fullText);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy. Please copy manually.');
    }
  }

  function handleClear() {
    reset();
    setSavedText('');
  }

  const recBadge = recordingBadge(status);
  const txBadge = transcriptionBadge({
    status,
    saving,
    isSaved,
    hasText: Boolean(fullText),
    hasInterim: Boolean(interimText),
  });

  return (
    <section className="card" aria-labelledby="recorder-title">
      <div className="card-head">
        <h2 id="recorder-title">Record</h2>
        <div className="badge-row">
          <StatusBadge caption="Recording" {...recBadge} />
          <StatusBadge caption="Transcription" {...txBadge} />
        </div>
      </div>

      {!supported && (
        <div className="notice notice-warning" role="alert">
          Your browser does not support live speech recognition. Use the latest Chrome, Edge or Safari. You can still
          type or paste text below and save it.
        </div>
      )}

      <div className="controls-row">
        <label className="field">
          <span className="field-label">Speech language</span>
          <select value={languageChoice} onChange={(e) => setLanguageChoice(e.target.value)} disabled={busy}>
            {SPEECH_LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={autoSave} onChange={(e) => setAutoSave(e.target.checked)} />
          <span>Auto-save when I stop</span>
        </label>
      </div>
      <p className="hint">{option.hint}</p>

      <div className="mic-row">
        <button
          type="button"
          className={`mic-btn${isRecording ? ' recording' : ''}`}
          onClick={isRecording ? stop : start}
          disabled={!supported || status === 'processing'}
          aria-pressed={isRecording}
          aria-label={isRecording ? 'Stop recording' : 'Start recording'}
        >
          {isRecording ? <Square /> : <Mic />}
        </button>
        <div className="mic-info">
          <strong>{isRecording ? 'Listening - tap to stop' : 'Tap the microphone to start'}</strong>
          <span className="timer" aria-label="Recording time">
            {formatDuration(elapsed)}
          </span>
        </div>
        {detected && (
          <span className="chip" title="Detected language">
            Detected: {LANGUAGE_LABELS[detected]}
          </span>
        )}
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {busy ? (
        <div className="transcript live" aria-live="polite" aria-label="Live transcript">
          {fullText ? (
            <>
              <span>{finalText}</span>
              {interimText && <span className="interim"> {interimText}</span>}
            </>
          ) : (
            <span className="placeholder">Start speaking…</span>
          )}
        </div>
      ) : (
        <textarea
          className="transcript"
          rows={6}
          value={finalText}
          onChange={(e) => setText(e.target.value)}
          placeholder="Your transcript appears here. You can edit it, or type text, before saving."
          aria-label="Transcript"
        />
      )}
      <div className="counter" aria-live="off">
        {fullText.length.toLocaleString()} / {MAX_LENGTH.toLocaleString()} characters
      </div>

      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={handleSave} disabled={!fullText || busy || saving || isSaved}>
          <Save /> {saving ? 'Saving…' : isSaved ? 'Saved' : 'Save transcription'}
        </button>
        <button type="button" className="btn" onClick={handleCopy} disabled={!fullText}>
          <Copy /> Copy
        </button>
        <button type="button" className="btn btn-ghost" onClick={handleClear} disabled={busy || (!fullText && !error)}>
          <Eraser /> Clear
        </button>
      </div>
    </section>
  );
}
