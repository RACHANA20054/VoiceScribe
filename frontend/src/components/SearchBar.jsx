import { Search, X } from 'lucide-react';

/**
 * Search box + language filter. State lives in the parent (Dashboard) so the
 * query can be debounced before it hits the API.
 */
export default function SearchBar({ query, onQueryChange, language, onLanguageChange }) {
  return (
    <div className="search-bar" role="search">
      <label className="search-input">
        <Search aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search transcriptions…"
          aria-label="Search transcriptions"
        />
        {query && (
          <button type="button" className="clear-btn" onClick={() => onQueryChange('')} aria-label="Clear search">
            <X />
          </button>
        )}
      </label>
      <select value={language} onChange={(e) => onLanguageChange(e.target.value)} aria-label="Filter by language">
        <option value="">All languages</option>
        <option value="en">English</option>
        <option value="hi">Hindi</option>
        <option value="hinglish">Hinglish</option>
      </select>
    </div>
  );
}
