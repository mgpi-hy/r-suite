// The website's eight themes (app/globals.css on the site; border, dim and
// bgSecondary are the site's own colour-mix values, precomputed), under the website's names, so a choice made on
// either side carries to the other.
const THEMES = {
  light: { bg: '#fffefd', bgSecondary: '#f6f0f4', text: '#493544', dim: '#7c6d78', bright: '#493544', border: '#d3c7db', cyan: '#765194', ice: '#326f67', rust: '#93611e', blood: '#ba3f42', amber: '#9f3f61', selection: '#974768', bar: '#eadfe9' },
  dark: { bg: '#120f1e', bgSecondary: '#1d192e', text: '#ebe3ef', dim: '#aea8b4', bright: '#ebe3ef', border: '#374f52', cyan: '#86d7bf', ice: '#c4a5f3', rust: '#b24f8a', blood: '#ff8a78', amber: '#f19cc3', selection: '#5a3a86', bar: '#2b2542' },
  bromber: { bg: '#1c1b18', bgSecondary: '#292925', text: '#e7d8b7', dim: '#aea38a', bright: '#e7d8b7', border: '#404a4c', cyan: '#8daeb9', ice: '#a8b58b', rust: '#bd8352', blood: '#d77b66', amber: '#d8b46a', selection: '#465e6a', bar: '#383b34' },
  gruvbox: { bg: '#1d2021', bgSecondary: '#2b2b2a', text: '#ebdbb2', dim: '#b1a789', bright: '#ebdbb2', border: '#3e4b47', cyan: '#83a598', ice: '#8ec07c', rust: '#d65d0e', blood: '#fb4934', amber: '#fabd2f', selection: '#076678', bar: '#3c3836' },
  mgpi: { bg: '#0f1613', bgSecondary: '#18231e', text: '#f1e7dc', dim: '#b2aca4', bright: '#f1e7dc', border: '#573b43', cyan: '#ef8aa8', ice: '#8fc49c', rust: '#b8456a', blood: '#ff7a7a', amber: '#e2c07a', selection: '#8a2f52', bar: '#24322b' },
  gmpi: { bg: '#0c0a0c', bgSecondary: '#1a1215', text: '#e9e1d9', dim: '#aba5a0', bright: '#e9e1d9', border: '#542227', cyan: '#ec5460', ice: '#bfc6d0', rust: '#8e2330', blood: '#ff6b6b', amber: '#e39062', selection: '#8e2330', bar: '#2a1c20' },
  pgmi: { bg: '#170c07', bgSecondary: '#28150c', text: '#f2e0cc', dim: '#b5a595', bright: '#f2e0cc', border: '#5c3c22', cyan: '#f0a15a', ice: '#a9b98c', rust: '#9a4519', blood: '#ff6a55', amber: '#eccf8f', selection: '#8f3c18', bar: '#3d2012' },
  ipmg: { bg: '#fbf7ee', bgSecondary: '#f4eee0', text: '#2a2431', dim: '#655f66', bright: '#2a2431', border: '#b8c6d8', cyan: '#2b5ea8', ice: '#2f7a6a', rust: '#74428e', blood: '#b5452f', amber: '#8c6410', selection: '#2b5ea8', bar: '#ebe2cf' },
} as const

export type ThemeName = keyof typeof THEMES
export const themeNames = Object.keys(THEMES) as ThemeName[]
// Old and alternative names, including the website's `default` (light unless
// reading Brómber) and the themes it renamed.
const ALIASES: Record<string, string> = {
  default: 'light', 'belladonna-light': 'light', belladonna: 'dark',
  dracula: 'mgpi', bloodmoon: 'gmpi', seraph: 'ipmg', brombr: 'bromber', 'brómber': 'bromber',
}
export const THEME_LABELS: Record<ThemeName, string> = {
  light: 'white Belladonna: jade, violet and rose',
  dark: 'Belladonna by night: indigo, jade, lilac, rose',
  bromber: 'smoked timber, parchment, woad and brass',
  gruvbox: 'hard gruvbox, a harvest field at dusk',
  mgpi: 'a rose garden at night',
  gmpi: 'the blood moon',
  pgmi: 'poppies: umber, burnt orange, crimson',
  ipmg: 'an illuminated manuscript',
}
// A small mark in the status line, from each theme's ornament on the website
export const THEME_MARKS: Record<ThemeName, string> = {
  light: '─(v)─', dark: '─(@)─', bromber: '─<@>─', gruvbox: '─\\|/─',
  mgpi: '─{@}─', pgmi: '─(*)─', ipmg: '─}+{─', gmpi: '─) (─',
}
export function resolveTheme(value: string): ThemeName | undefined {
  const aliases = ALIASES
  const name = aliases[value] || value
  return Object.hasOwn(THEMES, name) ? name as ThemeName : undefined
}
export function savedTheme(): ThemeName {
  try {
    const site = JSON.parse(localStorage.getItem('synestheizure-state') || '{}').theme
    if (site) return resolveTheme(site) || 'light'
    return resolveTheme(localStorage.getItem('r-suite-theme') || 'light') || 'light'
  } catch { return 'light' }
}
export function applyTheme(name: ThemeName) {
  const t = THEMES[name]
  const root = document.documentElement
  const values: Record<string, string> = {
    bg: t.bg, 'bg-secondary': t.bgSecondary, 'bg-tertiary': t.bgSecondary,
    fg: t.text, 'fg-dim': t.dim, 'fg-bright': t.bright, border: t.border,
    pine: t.cyan, 'pine-dim': t.border, 'pine-bright': t.ice, cyan: t.cyan,
    rust: t.rust, 'rust-bright': t.blood, blood: t.blood, sand: t.amber,
    'sand-bright': t.amber, amber: t.amber, selection: t.selection,
    sage: t.ice, 'sage-bright': t.ice, slate: t.dim, 'slate-bright': t.text,
    aff: t.cyan, 'aff-dim': t.border, 'aff-text': t.cyan,
    neg: t.blood, 'neg-dim': t.border, 'neg-text': t.blood,
    prefix: t.cyan, root: t.amber, suffix: t.ice, infix: t.dim,
    high: t.ice, medium: t.amber, low: t.blood,
    parchment: t.bg, 'parchment-dark': t.bgSecondary, bar: t.bar,
    ink: t.text, 'ink-light': t.dim, 'ink-faint': t.border,
  }
  for (const [key, value] of Object.entries(values)) root.style.setProperty(`--color-${key}`, value)
  for (const side of ['aff', 'neg']) {
    root.style.setProperty(`--color-${side}-bg`, `color-mix(in srgb, var(--color-${side}) 8%, var(--color-bg))`)
    root.style.setProperty(`--color-${side}-border`, `color-mix(in srgb, var(--color-${side}) 35%, var(--color-bg))`)
  }
  for (const part of ['prefix', 'root', 'suffix', 'infix']) root.style.setProperty(`--color-${part}-light`, `color-mix(in srgb, var(--color-${part}) 12%, var(--color-bg))`)
  root.dataset.projectTheme = name
  root.style.colorScheme = name === 'light' || name === 'ipmg' ? 'light' : 'dark'
}
// Apply before React mounts, including saved preferences, to avoid a dark flash.
applyTheme(savedTheme())
