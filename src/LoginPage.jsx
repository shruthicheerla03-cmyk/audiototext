import { useState } from 'react'
import BrandMark from './BrandMark.jsx'
import './LoginPage.css'

const WAVEFORM_BARS = [
  22, 38, 56, 34, 76, 48, 88, 40, 68, 94, 52, 80, 42, 62, 30, 70, 46, 84,
  36, 60, 26, 74, 48, 66, 32, 52, 78, 38, 62, 28, 50, 72, 34, 58, 85, 42,
]

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')

  const submit = (event) => {
    event.preventDefault()
    window.location.assign('/workspace')
  }

  return (
    <main className="login-page">
      <section className="login-showcase" aria-label="Saywise introduction">
        <div className="showcase-orb showcase-orb--coral" aria-hidden="true" />
        <div className="showcase-orb showcase-orb--violet" aria-hidden="true" />

        <a className="login-brand" href="/" aria-label="Saywise Transcript Studio home">
          <BrandMark size={36} variant="light" />
          <span className="login-brand-text">
            <b>saywise</b>
            <small>Transcript Studio</small>
          </span>
        </a>

        <div className="showcase-copy">
          <span className="showcase-kicker">
            <span className="kicker-dot" aria-hidden="true" />
            YOUR WORDS, IN FOCUS
          </span>
          <h1>
            Every conversation has something <span>worth finding.</span>
          </h1>
          <p>
            Turn recordings into clear, searchable transcripts in English, Telugu, and Hindi—and
            keep the moments that matter right where you need them.
          </p>

          <div className="showcase-pills" aria-label="Studio highlights">
            <span>English · Telugu · Hindi</span>
            <span>Interactive waveform</span>
            <span>TXT · DOCX · SRT · VTT</span>
          </div>
        </div>

        <div className="preview-card" aria-hidden="true">
          <div className="preview-card-top">
            <span className="preview-file-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <path d="M12 19v3" />
              </svg>
            </span>
            <div className="preview-card-title">
              <b>Team conversation</b>
              <small>Transcript preview</small>
            </div>
            <span className="preview-ready">
              <i /> Ready
            </span>
          </div>

          <div className="waveform">
            {WAVEFORM_BARS.map((height, index) => (
              <i
                key={index}
                className={index < 14 ? 'is-played' : ''}
                style={{ '--bar-height': `${height}%` }}
              />
            ))}
          </div>

          <p className="preview-quote">“Let’s make it easier to find the moments we need…”</p>
          <div className="preview-progress">
            <i />
          </div>
        </div>

        <div className="showcase-footer">
          <span>Made for the conversations that move you forward.</span>
          <span>Audio-to-Text Workspace</span>
        </div>
      </section>

      <section className="login-side">
        <div className="login-card">
          <div className="login-card-mark">
            <BrandMark size={40} variant="plum" />
            <span>saywise</span>
          </div>

          <span className="login-eyebrow">WELCOME BACK</span>
          <h2>Sign in to Saywise</h2>
          <p className="login-subtitle">Pick up where your conversations left off.</p>

          <form className="login-form" onSubmit={submit}>
            <div className="field-group">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="field-group">
              <div className="password-label-row">
                <label htmlFor="login-password">Password</label>
                <button
                  type="button"
                  className="forgot-link"
                  onClick={() =>
                    setMessage(
                      'Password recovery will be available when account sign-in is connected.'
                    )
                  }
                >
                  Forgot password?
                </button>
              </div>
              <div className="password-input-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className="show-password"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <label className="remember-row">
              <input type="checkbox" name="remember" />
              <span>Keep me signed in</span>
            </label>

            <button className="login-submit" type="submit">
              <span>Sign in to workspace</span>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </button>

            <p className="login-demo-note">
              Preview access: credentials are not verified yet.
            </p>
            {message && (
              <p className="login-message" role="status">
                {message}
              </p>
            )}
          </form>

          <div className="login-divider">
            <span>OR EXPLORE DIRECTLY</span>
          </div>

          <a className="workspace-preview-link" href="/workspace">
            <span>Open the workspace preview</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 17 17 7" />
              <path d="M8 7h9v9" />
            </svg>
          </a>

          <p className="login-terms">
            Your conversations, organized and ready when you are.
          </p>
        </div>

        <div className="login-side-footer">
          <span>© 2026 Saywise Studio</span>
          <span>Made for meaningful conversations</span>
        </div>
      </section>
    </main>
  )
}
