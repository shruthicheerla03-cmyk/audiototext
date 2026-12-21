import { useState } from 'react'
import './LoginPage.css'

function BrandMark() {
  return <span className="login-brand-mark" aria-hidden="true"><i /><i /><i /></span>
}

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')

  const submit = (event) => {
    event.preventDefault()
    window.location.assign('/workspace')
  }

  return <main className="login-page">
    <section className="login-showcase" aria-label="Saywise introduction">
      <a className="login-brand" href="/" aria-label="Saywise Transcript Studio home"><BrandMark />saywise</a>
      <div className="showcase-copy">
        <span className="showcase-kicker">YOUR WORDS, IN FOCUS</span>
        <h1>Every conversation has something worth finding.</h1>
        <p>Turn recordings into clear, searchable transcripts and keep the moments that matter close.</p>
      </div>
      <div className="preview-card" aria-hidden="true">
        <div className="preview-card-top"><span className="preview-file-icon">▤</span><div><b>Team conversation</b><small>Transcript preview</small></div><span className="preview-ready"><i /> Ready</span></div>
        <div className="waveform">{[20, 35, 54, 32, 73, 46, 87, 38, 65, 94, 51, 78, 40, 59, 29, 68, 44, 81, 35, 58, 25, 72, 45, 63, 30, 50, 75, 36, 60, 27, 48, 70, 33, 57, 83, 41].map((height, index) => <i key={index} style={{ '--bar-height': `${height}%` }} />)}</div>
        <p>“Let’s make it easier to find the moments we need…”</p>
        <div className="preview-progress"><i /></div>
      </div>
      <div className="showcase-footer"><span>Made for the conversations that move you forward.</span><span>01 / 03</span></div>
    </section>

    <section className="login-side">
      <div className="login-card">
        <div className="login-card-mark"><BrandMark /></div>
        <span className="login-eyebrow">WELCOME BACK</span>
        <h2>Sign in to Saywise</h2>
        <p className="login-subtitle">Pick up where your conversations left off.</p>

        <form className="login-form" onSubmit={submit}>
          <label htmlFor="login-email">Email address</label>
          <input id="login-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />

          <div className="password-label-row"><label htmlFor="login-password">Password</label><button type="button" className="forgot-link" onClick={() => setMessage('Password recovery will be available when account sign-in is connected.')}>Forgot password?</button></div>
          <div className="password-input-wrap"><input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required /><button type="button" className="show-password" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></div>

          <label className="remember-row"><input type="checkbox" name="remember" /><span>Keep me signed in</span></label>
          <button className="login-submit" type="submit">Sign in <span aria-hidden="true">→</span></button>
          <p className="login-demo-note">Preview access: credentials are not verified yet.</p>
          {message && <p className="login-message" role="status">{message}</p>}
        </form>

        <div className="login-divider"><span>NEW TO SAYWISE?</span></div>
        <a className="workspace-preview-link" href="/workspace">Open the workspace preview <span aria-hidden="true">↗</span></a>
        <p className="login-terms">Your conversations, organized and ready when you are.</p>
      </div>
      <div className="login-side-footer"><span>© 2026 Saywise Studio</span><span>Made for meaningful conversations</span></div>
    </section>
  </main>
}
