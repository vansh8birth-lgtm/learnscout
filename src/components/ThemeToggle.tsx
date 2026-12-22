import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { applyTheme, getInitialTheme, type Theme } from '@/services/theme'

interface ThemeToggleProps {
  variant?: 'default' | 'dark'
  className?: string
}

export function ThemeToggle({
  variant = 'default',
  className = '',
}: ThemeToggleProps): React.JSX.Element {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-[transform,color,background-color,border-color] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] ${
        variant === 'dark'
          ? 'border-white/10 bg-white/5 text-white/70 hover:border-white/25 hover:bg-white/10 hover:text-white'
          : 'border-line bg-surface text-muted shadow-[0_6px_16px_-14px_rgba(30,27,75,0.45)] hover:border-brand/35 hover:bg-brand-soft hover:text-brand-ink'
      } ${className}`}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
    >
      {theme === 'dark' ? (
        <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
    </button>
  )
}
