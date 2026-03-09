import { useEffect, useState, useCallback, useRef, type RefObject } from 'react'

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

const APPS = ['radish', 'resound', 'recount', 'reflex', 'riposte'] as const

interface CliLine {
  type: 'input' | 'output' | 'error'
  text: string
}

export function TuiShell({ appName, panes, shortcuts, siteUrl = 'https://synestheizure.net' }: TuiShellProps) {
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showThemes, setShowThemes] = useState(false)
  const [showCli, setShowCli] = useState(false)
  const [cliInput, setCliInput] = useState('')
  const [cliHistory, setCliHistory] = useState<CliLine[]>([])
  const [cmdHistory, setCmdHistory] = useState<string[]>([])
  const [cmdIndex, setCmdIndex] = useState(-1)
  const [focusIndex, setFocusIndex] = useState(-1)
  const cliInputRef = useRef<HTMLInputElement>(null)
  const cliScrollRef = useRef<HTMLDivElement>(null)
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
    if (el === cliInputRef.current) return false // CLI input is handled separately
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
  }, [])

  // Auto-scroll CLI output
  useEffect(() => {
    if (cliScrollRef.current) {
      cliScrollRef.current.scrollTop = cliScrollRef.current.scrollHeight
    }
  }, [cliHistory])

  // Focus CLI input when opened
  useEffect(() => {
    if (showCli) {
      setTimeout(() => cliInputRef.current?.focus(), 50)
    }
  }, [showCli])

  const addOutput = useCallback((text: string, type: 'output' | 'error' = 'output') => {
    setCliHistory(prev => [...prev, { type, text }])
  }, [])

  const handleCliSubmit = useCallback(() => {
    const raw = cliInput.trim()
    if (!raw) return

    setCliHistory(prev => [...prev, { type: 'input', text: raw }])
    setCmdHistory(prev => [raw, ...prev].slice(0, 50))
    setCmdIndex(-1)
    setCliInput('')

    const parts = raw.split(/\s+/)
    const cmd = parts[0].toLowerCase()
    const args = parts.slice(1)

    switch (cmd) {
      case 'help': {
        addOutput('Available commands:')
        addOutput('  cd <path>      Navigate (cd .., cd /, cd radish, cd resound, cd recount)')
        addOutput('  ls             List available apps')
        addOutput('  theme [name]   Show or change theme (default, gruvbox, dracula, bloodmoon, seraph)')
        addOutput('  clear          Clear CLI output')
        addOutput('  pwd            Show current path')
        addOutput('  whoami         About this app')
        addOutput('  help           Show this help')
        break
      }
      case 'clear': {
        setCliHistory([])
        break
      }
      case 'pwd': {
        addOutput(`~/SYNESTHEIZURE/${appName.toUpperCase()}`)
        break
      }
      case 'ls': {
        const apps = APPS.map(a => a === appName ? `${a}/  <-- you are here` : `${a}/`)
        addOutput('~/SYNESTHEIZURE/')
        apps.forEach(a => addOutput(`  ${a}`))
        break
      }
      case 'cd': {
        const target = (args[0] || '').replace(/\/$/, '').toLowerCase()
        if (!target || target === '~' || target === '/' || target === 'main') {
          window.location.href = siteUrl
        } else if (target === '..' || target === '~/synestheizure' || target === 'synestheizure') {
          window.location.href = siteUrl
        } else if (APPS.includes(target as typeof APPS[number])) {
          if (target === appName) {
            addOutput(`Already in ${appName}`)
          } else {
            window.location.href = `${siteUrl}/${target}/`
          }
        } else {
          addOutput(`cd: no such directory: ${target}`, 'error')
          addOutput('Try: cd radish, cd resound, cd recount, cd ..')
        }
        break
      }
      case 'theme': {
        const name = args[0]?.toLowerCase()
        if (!name) {
          addOutput(`Current theme: ${theme}`)
          addOutput(`Available: ${Object.keys(THEMES).join(', ')}`)
        } else if (name in THEMES) {
          setTheme(name as ThemeName)
          addOutput(`Theme set to: ${name}`)
        } else {
          addOutput(`Unknown theme: ${name}`, 'error')
          addOutput(`Available: ${Object.keys(THEMES).join(', ')}`)
        }
        break
      }
      case 'whoami': {
        addOutput(`${appName} — part of the SYNESTHEIZURE r-suite`)
        const descriptions: Record<string, string> = {
          radish: 'Etymology visualizer and word origin explorer',
          resound: 'Prosody analyzer for poetry and verse',
          recount: 'Personal data archaeology dashboard',
          reflex: 'Seizure event tracker and pattern analyzer',
          riposte: 'Computational argument evaluator for debate',
        }
        addOutput(descriptions[appName] || '')
        break
      }
      default: {
        addOutput(`command not found: ${cmd}`, 'error')
        addOutput('Type "help" for available commands')
      }
    }
  }, [cliInput, appName, siteUrl, theme, addOutput, setTheme])

  const handleCliKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleCliSubmit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setShowCli(false)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (cmdHistory.length > 0) {
        const next = Math.min(cmdIndex + 1, cmdHistory.length - 1)
        setCmdIndex(next)
        setCliInput(cmdHistory[next])
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (cmdIndex > 0) {
        const next = cmdIndex - 1
        setCmdIndex(next)
        setCliInput(cmdHistory[next])
      } else {
        setCmdIndex(-1)
        setCliInput('')
      }
    }
  }, [handleCliSubmit, cmdHistory, cmdIndex])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // : opens CLI (vim-style, not in inputs)
      if (e.key === ':' && !e.ctrlKey && !e.metaKey && !isInputFocused() && !showShortcuts && !showCli) {
        e.preventDefault()
        setShowCli(true)
        setShowThemes(false)
        return
      }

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
        if (showCli) { setShowCli(false); return }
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
  }, [showShortcuts, showThemes, showCli, focusIndex, panes, isInputFocused])

  const allShortcuts: ShortcutCategory[] = [
    ...shortcuts,
    {
      category: 'Global',
      items: [
        { keys: [':'], description: 'Open command line' },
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
      {/* CLI */}
      {showCli && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: 0,
            right: 0,
            zIndex: 42,
            fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
            fontSize: '12px',
          }}
        >
          {/* CLI output history */}
          {cliHistory.length > 0 && (
            <div
              ref={cliScrollRef}
              style={{
                maxHeight: '200px',
                overflowY: 'auto',
                background: t.bg,
                borderTop: `1px solid ${t.border}`,
                borderLeft: `1px solid ${t.border}`,
                borderRight: `1px solid ${t.border}`,
                padding: '6px 12px',
              }}
            >
              {cliHistory.map((line, i) => (
                <div key={i} style={{
                  color: line.type === 'input' ? t.cyan
                    : line.type === 'error' ? t.blood
                    : t.text,
                  lineHeight: '1.5',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}>
                  {line.type === 'input' ? `$ ${line.text}` : `  ${line.text}`}
                </div>
              ))}
            </div>
          )}

          {/* CLI input */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: t.bg,
              borderTop: `1px solid ${t.border}`,
              borderBottom: `1px solid ${t.border}`,
              padding: '4px 12px',
            }}
          >
            <span style={{ color: t.amber, marginRight: '8px', fontWeight: 600 }}>
              ~/SYNESTHEIZURE/{appName.toUpperCase()} $
            </span>
            <input
              ref={cliInputRef}
              type="text"
              value={cliInput}
              onChange={e => setCliInput(e.target.value)}
              onKeyDown={handleCliKeyDown}
              placeholder='Type "help" for commands'
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: t.bright,
                fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
                fontSize: '12px',
                caretColor: t.cyan,
              }}
            />
          </div>
        </div>
      )}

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
          {['main', 'radish', 'resound', 'recount'].filter(a => a !== appName).map(app => (
            <a
              key={app}
              href={app === 'main' ? siteUrl : `${siteUrl}/${app}/`}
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
            <kbd style={{ padding: '0 4px', background: t.border, color: t.cyan, fontSize: '10px' }}>:</kbd> cmd
            {' '}
            <kbd style={{ padding: '0 4px', background: t.border, color: t.cyan, fontSize: '10px' }}>?</kbd> keys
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
