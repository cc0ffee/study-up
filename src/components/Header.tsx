import { useEffect, useState } from "react"

interface HeaderProps {
  onRandom: () => void
  disabled: boolean
}

function getIsDark(): boolean {
  if (typeof document === "undefined") return false
  const t = document.documentElement.dataset.theme
  if (t === "dark") return true
  if (t === "light") return false
  return matchMedia("(prefers-color-scheme: dark)").matches
}

export function Header({ onRandom, disabled }: HeaderProps) {
  const [dark, setDark] = useState(getIsDark)

  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)")
    const sync = () => setDark(getIsDark())
    mq.addEventListener("change", sync)
    window.addEventListener("storage", sync)
    return () => {
      mq.removeEventListener("change", sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const toggleTheme = () => {
    const root = document.documentElement
    const sysDark = matchMedia("(prefers-color-scheme: dark)").matches
    const next = getIsDark() ? "light" : "dark"
    const matchesSys = (next === "dark") === sysDark

    root.setAttribute("data-theme-switching", "")
    try {
      if (matchesSys) localStorage.removeItem("theme")
      else localStorage.theme = next
    } catch {}
    if (matchesSys) delete root.dataset.theme
    else root.dataset.theme = next
    setDark(next === "dark")
    void getComputedStyle(root).color
    requestAnimationFrame(() =>
      requestAnimationFrame(() => root.removeAttribute("data-theme-switching")),
    )
  }

  return (
    <header className="header">
      <div className="header-left">
        <h1 className="header-title">studyup chicago</h1>
        <a
          className="header-back"
          href="https://cc00ffee.dev"
          title="Back to cc00ffee.dev"
        >
          <span className="back-arrow" aria-hidden="true">
            &larr;
          </span>
          <span>cc00ffee.dev</span>
        </a>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="header-random"
          onClick={onRandom}
          disabled={disabled}
          title="Pick a random spot from the current list"
        >
          random spot
        </button>

        <button
          type="button"
          className="theme-btn"
          onClick={toggleTheme}
          aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
          title={dark ? "Switch to light theme" : "Switch to dark theme"}
        >
          {dark ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
            </svg>
          )}
        </button>
      </div>
    </header>
  )
}
