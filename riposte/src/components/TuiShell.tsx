import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { applyTheme, resolveTheme, savedTheme, themeNames, THEME_LABELS, type ThemeName } from './themes'

interface ShortcutCategory { category: string; items: { keys: string[]; description: string }[] }
export interface TuiKey { key: string; label: string; run?: () => void }
interface TuiShellProps {
  appName: string
  panes: { name: string; ref: RefObject<HTMLElement | null> }[]
  shortcuts: ShortcutCategory[]
  siteUrl?: string
  /** App commands for the prompt. Return text to print, null when handled silently, undefined to fall through to the built-ins. */
  onCommand?: (command: string) => string | null | undefined
  /** Prepended to the output of `help`. */
  commandHelp?: string
  /** The DOS function-key row. Entries with `run` are buttons, so touch screens can use them too. */
  keys?: TuiKey[]
}
const APPS = ['radish', 'recount', 'reflex', 'resound', 'riposte', 'flowsheet']
const DESCRIPTIONS = ['word origins / root forge', 'personal data explorer', 'event log / patterns', 'prosody / scansion', 'argument editor / analysis', 'debate flow / round timer']
const interactive = 'input, textarea, select, button, a, [contenteditable="true"], [role="textbox"], [role="dialog"], dialog'

const dosPath = (appName: string) => `C:\\PROJECTS\\${appName.toUpperCase()}`

export function TuiHeader({ appName, children }: { appName: string; children?: ReactNode }) {
  return <header className="tui-header"><a className="tui-home" href="/" title="Back to synestheizure.net">{'C:\\'}</a><span className="tui-app-path">{`PROJECTS\\${appName.toUpperCase()}.EXE`}</span><div className="tui-header-tools">{children}</div></header>
}

/** View tabs, drawn as [ACTIVE] OTHER. Arrow keys move between them. */
export function TuiTabs<T extends string>({ tabs, active, onSelect, label }: { tabs: { id: T; label: string; hint?: string }[]; active: T; onSelect: (id: T) => void; label: string }) {
  return <div className="tui-tabs" role="tablist" aria-label={label} onKeyDown={event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const index = tabs.findIndex(tab => tab.id === active)
    const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
    onSelect(next.id)
    requestAnimationFrame(() => (event.currentTarget.querySelector(`[data-tab="${next.id}"]`) as HTMLElement | null)?.focus())
  }}>{tabs.map(tab => <button type="button" role="tab" key={tab.id} data-tab={tab.id} aria-selected={tab.id === active} tabIndex={tab.id === active ? 0 : -1} title={tab.hint} onClick={() => onSelect(tab.id)}>{tab.label}</button>)}</div>
}

export function TuiShell({ appName, panes, shortcuts, siteUrl = '/', onCommand, commandHelp, keys = [] }: TuiShellProps) {
  const [theme, setTheme] = useState<ThemeName>(savedTheme)
  const [dialog, setDialog] = useState<'theme' | 'help' | 'apps' | null>(null)
  const [input, setInput] = useState('')
  const [lines, setLines] = useState<string[]>([])
  const [expanded, setExpanded] = useState(false)
  const [paneName, setPaneName] = useState('ready')
  const inputRef = useRef<HTMLInputElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const outputRef = useRef<HTMLDivElement>(null)
  const history = useRef<string[]>([])
  const historyIndex = useRef(-1)
  const draft = useRef('')
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => { applyTheme(theme) }, [theme])
  useLayoutEffect(() => {
    document.documentElement.dataset.project = appName
    const footer = footerRef.current
    if (!footer) return
    const resize = new ResizeObserver(() => document.documentElement.style.setProperty('--tui-footer-height', `${footer.offsetHeight}px`))
    document.documentElement.style.setProperty('--tui-footer-height', `${footer.offsetHeight}px`)
    resize.observe(footer)
    return () => resize.disconnect()
  }, [appName])
  useEffect(() => {
    const modal = dialogRef.current
    if (!modal) return
    if (dialog && !modal.open) { returnFocus.current = document.activeElement as HTMLElement; modal.showModal() }
    if (!dialog && modal.open) { modal.close(); returnFocus.current?.focus({ preventScroll: true }) }
  }, [dialog])
  useEffect(() => { if (expanded) outputRef.current?.scrollTo(0, outputRef.current.scrollHeight) }, [lines, expanded])
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || document.querySelector('dialog[open]')) return
      if (event.key === 'F1') { event.preventDefault(); setDialog('help'); return }
      const fkey = keys.find(item => item.run && item.key === event.key)
      if (fkey && /^F\d+$/.test(event.key)) { event.preventDefault(); fkey.run?.(); return }
      if (event.key === 'F6') {
        const available = panes.filter(pane => pane.ref.current?.getClientRects().length)
        if (!available.length) return
        event.preventDefault()
        const current = available.findIndex(pane => pane.ref.current?.contains(document.activeElement))
        const next = available[(current + (event.shiftKey ? -1 : 1) + available.length) % available.length]
        next.ref.current?.focus({ preventScroll: true }); setPaneName(next.name)
        return
      }
      if ((event.target as HTMLElement).closest(interactive)) return
      if (event.key === ':') { event.preventDefault(); inputRef.current?.focus() }
      if (event.key === '?') { event.preventDefault(); setDialog('help') }
      if (event.key === 't') { event.preventDefault(); setDialog('theme') }
      if (event.key === 'j' || event.key === 'k') {
        const pane = panes.find(item => item.ref.current?.contains(document.activeElement))?.ref.current
        if (pane) { event.preventDefault(); pane.scrollBy({ top: event.key === 'j' ? 64 : -64, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [panes, keys])

  function changeTheme(next: ThemeName) {
    setTheme(next)
    try {
      localStorage.setItem('r-suite-theme', next)
      const raw = localStorage.getItem('synestheizure-state')
      const state = raw ? JSON.parse(raw) : {}
      localStorage.setItem('synestheizure-state', JSON.stringify({ ...state, theme: next }))
    } catch { /* Themes also work when storage is unavailable. */ }
  }
  function run() {
    const command = input.trim()
    if (!command) return
    history.current = [...history.current.slice(-49), command]; historyIndex.current = -1
    setInput('')
    const [verb, arg] = command.toLowerCase().split(/\s+/)
    let result = ''
    if (verb === 'clear') { setLines([]); return }
    const custom = onCommand?.(command)
    if (custom !== undefined) { setLines(previous => [...previous, `${dosPath(appName)}>${command}`, ...(custom ? [custom] : [])].slice(-80)); return }
    if (verb === 'help') result = (commandHelp ? commandHelp + '\n' : '') + `help · ls · cd <project> · theme <${themeNames.join('|')}> · pwd · whoami · clear`
    else if (verb === 'ls') result = APPS.map(app => `${app}/`).join('  ')
    else if (verb === 'pwd') result = dosPath(appName)
    else if (verb === 'whoami') result = 'guest@synestheizure'
    else if (verb === 'theme') {
      const next = arg && resolveTheme(arg)
      if (!arg) setDialog('theme')
      else if (next) { changeTheme(next); result = `theme: ${next}` }
      else result = `Unknown theme. Choose: ${themeNames.join(', ')}`
    } else if (verb === 'cd' || verb === 'open') {
      const target = (arg || '').replace(/^\//, '').replace(/\/$/, '')
      if (APPS.includes(target)) window.location.assign(`/${target}/index.html`)
      else if (['', '~', '..', 'main', 'home'].includes(target)) window.location.assign(siteUrl)
      else result = `Unknown project: ${arg}. Type ls to list projects.`
    } else result = `Command not found: ${verb}. Type help.`
    setLines(previous => [...previous, `${dosPath(appName)}>${command}`, ...(result ? [result] : [])].slice(-80))
  }

  return <>
    <footer className="tui-footer" ref={footerRef} onFocus={() => setExpanded(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setExpanded(false) }}>
      {expanded && lines.length > 0 && <div ref={outputRef} className="tui-transcript" role="log" aria-label="Command output">{lines.map((line, index) => <div key={index} className={line.startsWith(dosPath(appName) + '>') ? 'tui-echo' : undefined}>{line}</div>)}</div>}
      <form className="tui-prompt" onSubmit={event => { event.preventDefault(); run() }}>
        <label htmlFor="project-command">{dosPath(appName)}&gt;</label>
        <input id="project-command" ref={inputRef} aria-label="Terminal command" autoComplete="off" autoCapitalize="off" spellCheck={false} value={input} placeholder="type help" onChange={event => setInput(event.target.value)} onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); inputRef.current?.blur(); setExpanded(false) }
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault()
            if (historyIndex.current === -1) draft.current = input
            const next = event.key === 'ArrowUp' ? Math.min(history.current.length - 1, historyIndex.current + 1) : Math.max(-1, historyIndex.current - 1)
            historyIndex.current = next
            setInput(next === -1 ? draft.current : history.current[history.current.length - 1 - next] || '')
          }
        }} />
      </form>
      <div className="tui-status">
        <button type="button" className="tui-fkey" onClick={() => setDialog('help')}><b>F1</b> help</button>
        {keys.map(item => item.run
          ? <button type="button" className="tui-fkey" key={item.key + item.label} onClick={item.run}><b>{item.key}</b> {item.label}</button>
          : <span className="tui-fkey tui-fkey-hint" key={item.key + item.label}><b>{item.key}</b> {item.label}</span>)}
        <span className="tui-status-pane" aria-live="polite">{paneName}</span>
        <div className="tui-status-actions"><button type="button" onClick={() => setDialog('apps')}>projects</button><button type="button" onClick={() => setDialog('theme')} aria-label={`Theme: ${theme}. Change theme`}>{theme === 'bromber' ? 'Brómber' : theme}</button></div>
      </div>
    </footer>
    <dialog className="tui-dialog" ref={dialogRef} aria-labelledby="tui-dialog-title" onCancel={event => { event.preventDefault(); setDialog(null) }}>
      <div className="tui-dialog-heading"><h2 id="tui-dialog-title">{dialog === 'theme' ? 'C:\\THEMES' : dialog === 'apps' ? 'C:\\PROJECTS' : 'HELP.TXT'}</h2><button type="button" aria-label="Close dialog" onClick={() => setDialog(null)}>[esc / close]</button></div>
      <div className="tui-dialog-body">
        {dialog === 'theme' && themeNames.map(name => <button type="button" className="tui-choice" key={name} aria-pressed={theme === name} onClick={() => { changeTheme(name); setDialog(null) }}><span>{theme === name ? '[x]' : '[ ]'} {name === 'bromber' ? 'Brómber' : name}</span><small>{THEME_LABELS[name]}</small></button>)}
        {dialog === 'apps' && APPS.map((app, index) => <a className="tui-choice" href={`/${app}/index.html`} key={app}><span>{app === appName ? '>' : ' '} {app.toUpperCase()}.EXE</span><small>{DESCRIPTIONS[index]}</small></a>)}
        {dialog === 'help' && [...shortcuts, { category: 'Terminal', items: [{ keys: ['F6', 'Shift+F6'], description: 'Next / previous pane' }, { keys: ['Tab'], description: 'Next control' }, { keys: [':'], description: 'Command line' }, { keys: ['F1', '?'], description: 'This help' }, { keys: ['t'], description: 'Themes (outside text fields)' }, { keys: ['Esc'], description: 'Close dialog or fold command line' }] }].map((category, index) => <section key={index}><h3>{category.category}</h3><dl>{category.items.map((item, i) => <div key={i}><dt>{item.keys.join(' / ')}</dt><dd>{item.description}</dd></div>)}</dl></section>)}
      </div>
    </dialog>
  </>
}
