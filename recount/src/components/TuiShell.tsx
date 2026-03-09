import { useEffect, useState, useCallback, type RefObject } from 'react'

interface ShortcutItem {
  keys: string[]
  description: string
}

interface ShortcutCategory {
  category: string
  items: ShortcutItem[]
}

interface TuiShellProps {
  appName: string
  panes: { name: string; ref: RefObject<HTMLElement | null> }[]
  shortcuts: ShortcutCategory[]
  siteUrl?: string
}

// Same themes as the website
const THEMES = {
  default: {
    bg: '#0d0d0d',
    bgSecondary: '#111414',
    text: '#e5e7eb',
    dim: '#6b7280',
    bright: '#f3f4f6',
    border: '#004d40',
    cyan: '#00ffff',
    ice: '#a5f3fc',
    rust: '#b7410e',
    blood: '#ff2a00',
    amber: '#ffb432',
    selection: '#b7410e',
  },
  gruvbox: {
    bg: '#282828',
    bgSecondary: '#3c3836',
    text: '#ebdbb2',
    dim: '#928374',
    bright: '#fbf1c7',
    border: '#3c3836',
    cyan: '#83a598',
    ice: '#8ec07c',
    rust: '#cc241d',
    blood: '#fb4934',
    amber: '#fabd2f',
    selection: '#458588',
  },
  dracula: {
    bg: '#282a36',
    bgSecondary: '#44475a',
    text: '#f8f8f2',
    dim: '#6272a4',
    bright: '#f8f8f2',
    border: '#44475a',
    cyan: '#8be9fd',
    ice: '#bd93f9',
    rust: '#ff5555',
    blood: '#ff6e6e',
    amber: '#f1fa8c',
    selection: '#ff79c6',
  },
  bloodmoon: {
    bg: '#0a0a0a',
    bgSecondary: '#1a0000',
    text: '#d4d4d4',
    dim: '#666666',
    bright: '#e0e0e0',
    border: '#1a0000',
    cyan: '#ff6b6b',
    ice: '#ff8888',
    rust: '#8b0000',
    blood: '#dc143c',
    amber: '#ff4444',
    selection: '#8b0000',
  },
  seraph: {
    bg: '#fefefe',
    bgSecondary: '#e8e8e8',
    text: '#2d2d2d',
    dim: '#666666',
    bright: '#1a1a1a',
    border: '#e8e8e8',
    cyan: '#4a90d9',
    ice: '#87ceeb',
    rust: '#7c5295',
    blood: '#9966cc',
    amber: '#daa520',
    selection: '#b8860b',
  },
} as const

type ThemeName = keyof typeof THEMES

function applyTheme(name: ThemeName) {
  const t = THEMES[name]
  const root = document.documentElement
  root.style.setProperty('--color-bg', t.bg)
  root.style.setProperty('--color-bg-secondary', t.bgSecondary)
  root.style.setProperty('--color-fg', t.text)
  root.style.setProperty('--color-fg-dim', t.dim)
  root.style.setProperty('--color-fg-bright', t.bright)
  root.style.setProperty('--color-border', t.border)
  root.style.setProperty('--color-pine', t.cyan)
  root.style.setProperty('--color-pine-dim', t.border)
  root.style.setProperty('--color-pine-bright', t.ice)
  root.style.setProperty('--color-cyan', t.cyan)
  root.style.setProperty('--color-rust', t.rust)
  root.style.setProperty('--color-rust-bright', t.blood)
  root.style.setProperty('--color-blood', t.blood)
  root.style.setProperty('--color-sand', t.amber)
  root.style.setProperty('--color-amber', t.amber)
  root.style.setProperty('--color-selection', t.selection)
  root.style.setProperty('--color-sage', t.ice)
  root.style.setProperty('--color-slate', t.dim)

  // Also update body bg directly for apps using inline styles
  document.body.style.backgroundColor = t.bg
  document.body.style.color = t.text
}

export function TuiShell({ appName, panes, shortcuts, siteUrl = 'https://synestheizure.com' }: TuiShellProps) {
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showThemes, setShowThemes] = useState(false)
  const [focusIndex, setFocusIndex] = useState(-1)
  const [theme, setTheme] = useState<ThemeName>(() => {
    try {
      const saved = localStorage.getItem('r-suite-theme')
      if (saved && saved in THEMES) return saved as ThemeName
    } catch {}
    return 'default'
  })

  // Apply theme on mount and change
  useEffect(() => {
    applyTheme(theme)
    try { localStorage.setItem('r-suite-theme', theme) } catch {}
  }, [theme])

  const t = THEMES[theme]

  const isInputFocused = useCallback(() => {
    const el = document.activeElement
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
  }, [])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // ? toggles shortcuts overlay (not in inputs)
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !isInputFocused()) {
        e.preventDefault()
        setShowShortcuts(prev => !prev)
        setShowThemes(false)
        return
      }

      // t toggles theme picker (not in inputs)
      if (e.key === 't' && !e.ctrlKey && !e.metaKey && !isInputFocused() && !showShortcuts) {
        e.preventDefault()
        setShowThemes(prev => !prev)
        return
      }

      // Escape closes any overlay
      if (e.key === 'Escape') {
        if (showShortcuts) { setShowShortcuts(false); return }
        if (showThemes) { setShowThemes(false); return }
      }

      // Tab cycles panes (not in inputs, not with modifiers)
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !isInputFocused() && panes.length > 0) {
        e.preventDefault()
        const next = e.shiftKey
          ? (focusIndex <= 0 ? panes.length - 1 : focusIndex - 1)
          : (focusIndex + 1) % panes.length
        setFocusIndex(next)
        panes[next]?.ref.current?.focus()
        return
      }

      // j/k scroll active pane (not in inputs)
      if ((e.key === 'j' || e.key === 'k') && !e.ctrlKey && !e.metaKey && !isInputFocused()) {
        const pane = focusIndex >= 0 ? panes[focusIndex]?.ref.current : null
        if (pane) {
          pane.scrollBy({ top: e.key === 'j' ? 80 : -80, behavior: 'smooth' })
        }
        return
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showShortcuts, showThemes, focusIndex, panes, isInputFocused])

  const allShortcuts: ShortcutCategory[] = [
    ...shortcuts,
    {
      category: 'Global',
      items: [
        { keys: ['?'], description: 'Toggle keyboard shortcuts' },
        { keys: ['t'], description: 'Toggle theme picker' },
        { keys: ['Tab'], description: 'Cycle focus between panes' },
        { keys: ['j', 'k'], description: 'Scroll active pane' },
        { keys: ['Esc'], description: 'Close overlay' },
      ],
    },
  ]

  const themeNames = Object.keys(THEMES) as ThemeName[]

  return (
    <>
      {/* Status bar */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '3px 12px',
          background: `${t.border}4d`,
          borderTop: `1px solid ${t.border}`,
          fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
          fontSize: '11px',
          zIndex: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <a
            href={siteUrl}
            style={{
              color: t.dim,
              textDecoration: 'none',
            }}
          >
            ~/SYNESTHEIZURE
          </a>
          <span style={{ color: t.dim }}>/</span>
          <span style={{ color: t.amber, fontWeight: 600 }}>
            {appName.toUpperCase()}
          </span>

          <span style={{ color: t.dim, margin: '0 6px' }}>|</span>

          {/* Sister app links */}
          {['radish', 'resound', 'recount'].filter(a => a !== appName).map(app => (
            <a
              key={app}
              href={`${siteUrl}/${app}/`}
              style={{
                color: t.dim,
                textDecoration: 'none',
                fontSize: '10px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginRight: '8px',
              }}
              onMouseEnter={e => e.currentTarget.style.color = t.cyan}
              onMouseLeave={e => e.currentTarget.style.color = t.dim}
            >
              {app}
            </a>
          ))}

          {focusIndex >= 0 && panes[focusIndex] && (
            <span
              style={{
                padding: '1px 8px',
                background: t.border,
                color: t.text,
                fontSize: '10px',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginLeft: '4px',
              }}
            >
              {panes[focusIndex].name}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Theme indicator */}
          <button
            onClick={() => setShowThemes(prev => !prev)}
            style={{
              background: 'none',
              border: 'none',
              color: t.dim,
              cursor: 'pointer',
              fontSize: '10px',
              fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              padding: '0 4px',
            }}
          >
            {theme}
          </button>

          <span style={{ color: `${t.text}80` }}>
            <kbd style={{ padding: '0 4px', background: t.border, color: t.cyan, fontSize: '10px' }}>?</kbd> shortcuts
          </span>
        </div>
      </div>

      {/* Theme picker popover */}
      {showThemes && (
        <div
          style={{
            position: 'fixed',
            bottom: '28px',
            right: '12px',
            background: t.bg,
            border: `1px solid ${t.border}`,
            padding: '8px',
            zIndex: 45,
            fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
            fontSize: '11px',
            minWidth: '120px',
          }}
        >
          <div style={{
            fontSize: '10px',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            color: t.amber,
            fontWeight: 600,
            marginBottom: '6px',
            padding: '0 4px',
          }}>
            THEME
          </div>
          {themeNames.map(name => (
            <button
              key={name}
              onClick={() => { setTheme(name); setShowThemes(false) }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                padding: '4px 8px',
                background: theme === name ? t.border : 'transparent',
                border: 'none',
                color: theme === name ? t.cyan : t.text,
                cursor: 'pointer',
                fontSize: '11px',
                fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
                textAlign: 'left',
              }}
            >
              {/* Color preview dots */}
              <span style={{ display: 'flex', gap: '2px' }}>
                <span style={{ width: '6px', height: '6px', background: THEMES[name].cyan, display: 'inline-block' }} />
                <span style={{ width: '6px', height: '6px', background: THEMES[name].amber, display: 'inline-block' }} />
                <span style={{ width: '6px', height: '6px', background: THEMES[name].rust, display: 'inline-block' }} />
              </span>
              {name}
            </button>
          ))}
        </div>
      )}

      {/* Shortcut overlay */}
      {showShortcuts && (
        <>
          <div
            onClick={() => setShowShortcuts(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.7)',
              zIndex: 50,
              backdropFilter: 'blur(2px)',
            }}
          />
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 50,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              pointerEvents: 'none',
            }}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                background: t.bg,
                border: `1px solid ${t.border}`,
                maxWidth: '560px',
                width: '100%',
                maxHeight: '80vh',
                overflowY: 'auto',
                pointerEvents: 'auto',
                fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
              }}
            >
              {/* Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderBottom: `1px solid ${t.border}`,
                }}
              >
                <h2 style={{ color: t.amber, fontWeight: 700, fontSize: '14px', margin: 0 }}>
                  KEYBOARD SHORTCUTS
                </h2>
                <button
                  onClick={() => setShowShortcuts(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: t.text,
                    cursor: 'pointer',
                    fontSize: '16px',
                    padding: '0 4px',
                  }}
                >
                  x
                </button>
              </div>

              {/* Categories */}
              <div style={{ padding: '12px 16px' }}>
                {allShortcuts.map(cat => (
                  <div key={cat.category} style={{ marginBottom: '16px' }}>
                    <h3
                      style={{
                        color: t.cyan,
                        fontWeight: 600,
                        fontSize: '11px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.1em',
                        marginBottom: '6px',
                      }}
                    >
                      {cat.category}
                    </h3>
                    {cat.items.map((item, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '3px 0',
                        }}
                      >
                        <span style={{ color: t.text, fontSize: '12px' }}>
                          {item.description}
                        </span>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          {item.keys.map((key, j) => (
                            <kbd
                              key={j}
                              style={{
                                padding: '1px 8px',
                                background: t.border,
                                color: t.cyan,
                                fontSize: '11px',
                                border: `1px solid ${t.border}80`,
                              }}
                            >
                              {key}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div
                style={{
                  padding: '8px 16px',
                  borderTop: `1px solid ${t.border}80`,
                  textAlign: 'center',
                  fontSize: '10px',
                  color: `${t.text}66`,
                }}
              >
                Press <kbd style={{ padding: '0 4px', background: t.border }}>?</kbd> or{' '}
                <kbd style={{ padding: '0 4px', background: t.border }}>Esc</kbd> to close
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
