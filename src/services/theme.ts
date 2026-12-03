const THEME_KEY = 'learnscout:theme'

export type Theme = 'light' | 'dark'

export function getStoredTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* Storage can be blocked; the visual theme still applies for this visit. */
  }

  const themeColor = theme === 'dark' ? '#0a0c18' : '#f7f7fb'
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = themeColor
}

export function getInitialTheme(): Theme {
  return getStoredTheme()
}
