const THEME_KEY = 'learnscout:theme'

export type Theme = 'light' | 'dark'

/**
 * Single seasonal-theme switch for the 2027 New Year (Obsidian & Gold) edition.
 * Set this to false to return LearnScout to its default look; the historical
 * Christmas stylesheet stays in the repo but is no longer imported or enabled.
 */
export const NEW_YEAR_THEME_ENABLED = true
export const NEW_YEAR_THEME_ID = 'new-year-2027'

/** Apply or remove the seasonal data-theme hook before the app first renders. */
export function applySeasonalTheme(): void {
  const root = document.documentElement
  if (NEW_YEAR_THEME_ENABLED) {
    root.setAttribute('data-theme', NEW_YEAR_THEME_ID)
  } else {
    root.removeAttribute('data-theme')
  }
}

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

  const seasonalActive = root.getAttribute('data-theme') === NEW_YEAR_THEME_ID
  const themeColor = seasonalActive ? '#070709' : theme === 'dark' ? '#090E1A' : '#FAF9F6'
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = themeColor
}

export function getInitialTheme(): Theme {
  return getStoredTheme()
}
