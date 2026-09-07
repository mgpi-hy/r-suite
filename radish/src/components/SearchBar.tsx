import { useState, useRef, useEffect, useId } from 'react'

// MVP: hardcoded suggestions for typeahead
const SUGGESTIONS = [
  'etymology', 'philosophy', 'democracy', 'telephone', 'manuscript',
  'radical', 'biology', 'chronology', 'transport', 'benevolent',
  'malicious', 'construct', 'describe', 'photograph', 'synchronize',
  'antidote', 'hyperactive', 'submarine', 'international', 'prehistoric',
  'metamorphosis', 'catastrophe', 'gymnasium', 'aristocrat', 'pedagogy',
]

interface SearchBarProps {
  onSearch: (word: string) => void
  loading?: boolean
}

export function SearchBar({ onSearch, loading }: SearchBarProps) {
  const listId = useId()
  const [query, setQuery] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const filtered = query.length >= 2
    ? SUGGESTIONS.filter(w => w.startsWith(query.toLowerCase())).slice(0, 8)
    : []

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const submit = (word: string) => {
    const trimmed = word.trim()
    if (!trimmed) return
    setQuery(trimmed)
    setSelectedIndex(-1)
    setShowSuggestions(false)
    onSearch(trimmed)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (selectedIndex >= 0 && selectedIndex < filtered.length) {
        submit(filtered[selectedIndex])
      } else {
        submit(query)
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(i => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(i => Math.max(i - 1, -1))
    } else if (e.key === 'Escape') {
      setShowSuggestions(false)
    }
  }

  return (
    <div ref={containerRef} className="max-w-xl mx-auto relative">
      <form className="word-command" onSubmit={event => { event.preventDefault(); submit(query) }}>
        <label htmlFor={`${listId}-input`}>$ lookup</label>
        <input
          ref={inputRef}
          id={`${listId}-input`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showSuggestions && filtered.length > 0}
          aria-controls={showSuggestions && filtered.length > 0 ? listId : undefined}
          aria-activedescendant={showSuggestions && selectedIndex >= 0 ? `${listId}-${selectedIndex}` : undefined}
          type="text"
          value={query}
          onChange={e => {
            setQuery(e.target.value)
            setSelectedIndex(-1)
            setShowSuggestions(true)
          }}
          onFocus={() => setShowSuggestions(true)}
          onKeyDown={handleKeyDown}
          aria-label="Word to look up" placeholder="Look up a word..."
          disabled={loading}
          className="w-full px-5 py-3 text-base font-mono
            bg-[var(--color-bg-secondary)] border border-[var(--color-border)]
            text-[var(--color-fg-bright)]
            placeholder:text-[var(--color-fg-dim)]
            focus:outline-none focus:border-[var(--color-pine)]
            transition-all disabled:opacity-50"
        />
        <button type="submit" disabled={loading || !query.trim()}>{loading ? '[…]' : '[lookup]'}</button>
      </form>

      {/* Suggestions dropdown */}
      {showSuggestions && filtered.length > 0 && (
        <ul role="listbox" id={listId} className="absolute z-50 w-full mt-1 py-1 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] shadow-lg overflow-hidden">
          {filtered.map((word, i) => (
            <li
              key={word}
              id={`${listId}-${i}`} role="option" aria-selected={i === selectedIndex}
              onMouseDown={() => submit(word)}
              onMouseEnter={() => setSelectedIndex(i)}
              className={`px-5 py-2 cursor-pointer font-mono text-sm transition-colors ${
                i === selectedIndex
                  ? 'bg-[var(--color-pine-dim)]/20 text-[var(--color-pine-bright)]'
                  : 'text-[var(--color-fg)] hover:bg-[var(--color-pine-dim)]/10'
              }`}
            >
              {word}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
