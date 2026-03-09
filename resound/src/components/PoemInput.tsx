import { useState } from 'react'

const SONNET_18 = `Shall I compare thee to a summer's day?
Thou art more lovely and more temperate:
Rough winds do shake the darling buds of May,
And summer's lease hath all too short a date:
Sometime too hot the eye of heaven shines,
And often is his gold complexion dimm'd;
And every fair from fair sometime declines,
By chance, or nature's changing course untrimm'd;
But thy eternal summer shall not fade,
Nor lose possession of that fair thou ow'st;
Nor shall death brag thou wander'st in his shade,
When in eternal lines to time thou grow'st:
So long as men can breathe, or eyes can see,
So long lives this, and this gives life to thee.`

const THE_RAVEN = `Once upon a midnight dreary, while I pondered, weak and weary,
Over many a quaint and curious volume of forgotten lore,
While I nodded, nearly napping, suddenly there came a tapping,
As of some one gently rapping, rapping at my chamber door.
"'Tis some visitor," I muttered, "tapping at my chamber door,
Only this and nothing more."

Ah, distinctly I remember it was in the bleak December;
And each separate dying ember wrought its ghost upon the floor.
Eagerly I wished the morrow; vainly I had sought to borrow
From my books surcease of sorrow, sorrow for the lost Lenore,
For the rare and radiant maiden whom the angels name Lenore,
Nameless here for evermore.

And the silken, sad, uncertain rustling of each purple curtain
Thrilled me, filled me with fantastic terrors never felt before;
So that now, to still the beating of my heart, I stood repeating
"'Tis some visitor entreating entrance at my chamber door,
Some late visitor entreating entrance at my chamber door;
This it is and nothing more."`

const HAIKU = `An old silent pond
A frog jumps into the pond
Splash! Silence again.`

const LIMERICK = `There once was a man from the coast
Who loved eating cinnamon toast
He'd eat it all day
In every which way
Till crumbs were the thing he feared most`

const EXAMPLES: { label: string; title: string; text: string }[] = [
  { label: 'Sonnet 18', title: 'Sonnet 18', text: SONNET_18 },
  { label: 'The Raven (excerpt)', title: 'The Raven', text: THE_RAVEN },
  { label: 'Haiku', title: 'Haiku', text: HAIKU },
  { label: 'Limerick', title: 'Limerick', text: LIMERICK },
]

interface PoemInputProps {
  poemText: string
  poemTitle: string
  onTextChange: (text: string) => void
  onTitleChange: (title: string) => void
  onAnalyze: () => void
  loading: boolean
  dictLoaded: boolean
}

export function PoemInput({
  poemText,
  poemTitle,
  onTextChange,
  onTitleChange,
  onAnalyze,
  loading,
  dictLoaded,
}: PoemInputProps) {
  const [focused, setFocused] = useState<'title' | 'text' | null>(null)

  const handleExample = (ex: typeof EXAMPLES[number]) => {
    onTitleChange(ex.title)
    onTextChange(ex.text)
  }

  const canAnalyze = dictLoaded && !loading && poemText.trim().length > 0

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      padding: '12px',
      gap: '8px',
      overflow: 'hidden',
    }}>
      {/* Title */}
      <input
        type="text"
        value={poemTitle}
        onChange={e => onTitleChange(e.target.value)}
        onFocus={() => setFocused('title')}
        onBlur={() => setFocused(null)}
        placeholder="Untitled"
        style={{
          background: '#0f1212',
          border: `1px solid ${focused === 'title' ? '#7accc8' : '#2a3535'}`,
          color: '#e8f0f0',
          fontFamily: 'var(--font-mono)',
          fontSize: '13px',
          padding: '6px 10px',
          borderRadius: '2px',
          outline: 'none',
          transition: 'border-color 0.15s',
          flexShrink: 0,
        }}
      />

      {/* Textarea */}
      <textarea
        value={poemText}
        onChange={e => onTextChange(e.target.value)}
        onFocus={() => setFocused('text')}
        onBlur={() => setFocused(null)}
        placeholder="Paste or type a poem..."
        style={{
          background: '#0f1212',
          border: `1px solid ${focused === 'text' ? '#7accc8' : '#2a3535'}`,
          color: '#e8f0f0',
          fontFamily: 'var(--font-mono)',
          fontSize: '13px',
          lineHeight: '1.6',
          padding: '10px',
          borderRadius: '2px',
          outline: 'none',
          resize: 'none',
          flex: 1,
          minHeight: 0,
          transition: 'border-color 0.15s',
        }}
      />

      {/* Examples */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', flexShrink: 0 }}>
        {EXAMPLES.map(ex => (
          <button
            key={ex.label}
            onClick={() => handleExample(ex)}
            style={{
              background: 'transparent',
              border: '1px solid #2a3535',
              color: '#b8c4c4',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              padding: '4px 10px',
              borderRadius: '2px',
              cursor: 'pointer',
              transition: 'border-color 0.15s, color 0.15s',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = '#7accc8'
              e.currentTarget.style.color = '#7accc8'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = '#2a3535'
              e.currentTarget.style.color = '#b8c4c4'
            }}
          >
            {ex.label}
          </button>
        ))}
      </div>

      {/* Analyze button */}
      <button
        onClick={onAnalyze}
        disabled={!canAnalyze}
        style={{
          background: canAnalyze ? '#2a4d4d' : '#1a2525',
          border: 'none',
          color: canAnalyze ? '#e8f0f0' : '#5a6868',
          fontFamily: 'var(--font-mono)',
          fontSize: '13px',
          fontWeight: 600,
          letterSpacing: '0.08em',
          padding: '10px',
          borderRadius: '2px',
          cursor: canAnalyze ? 'pointer' : 'not-allowed',
          transition: 'background 0.15s',
          flexShrink: 0,
        }}
        onMouseEnter={e => {
          if (canAnalyze) e.currentTarget.style.background = '#3d7070'
        }}
        onMouseLeave={e => {
          if (canAnalyze) e.currentTarget.style.background = '#2a4d4d'
        }}
      >
        {loading ? 'ANALYZING...' : 'ANALYZE'}
      </button>
    </div>
  )
}
