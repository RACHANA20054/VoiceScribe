/**
 * Small coloured pill used for recording / transcription / API status.
 * tone: neutral | info | success | warning | danger
 */
export default function StatusBadge({ label, caption, tone = 'neutral', pulse = false }) {
  return (
    <span className={`badge badge-${tone}`} role="status">
      <span className={`badge-dot${pulse ? ' pulse' : ''}`} aria-hidden="true" />
      {caption && <span className="badge-caption">{caption}</span>}
      <span className="badge-label">{label}</span>
    </span>
  );
}
