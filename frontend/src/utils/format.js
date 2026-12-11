import { LANGUAGE_LABELS } from './languageDetector.js';

/** "9 Dec 2026, 1:53 pm" in the viewer's local time zone. */
export function formatDateTime(isoString) {
  if (!isoString) return '';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(isoString)
  );
}

/** 75 -> "1:15" */
export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(totalSeconds || 0));
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** True when the record was edited after it was created (ignores sub-second save jitter). */
export function wasEdited(item) {
  return new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime() > 1000;
}

/** Copies text to the clipboard, with a fallback for older browsers / insecure contexts. */
export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) throw new Error('Copy failed');
}

/** Downloads a transcription as a UTF-8 .txt file. */
export function downloadTranscriptionAsTxt(item) {
  const lines = [
    `Transcription #${item.id}`,
    `Date: ${formatDateTime(item.createdAt)}`,
    `Language: ${LANGUAGE_LABELS[item.language] ?? item.language}`,
    `Words: ${item.wordCount}`,
    '',
    item.text,
    '',
  ];
  // The BOM makes Windows Notepad display Devanagari text correctly.
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `transcription-${item.id}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
