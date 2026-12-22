
import { useState } from 'react'
import { signUp, confirmSignUp } from 'aws-amplify/auth'
import './SignupPage.css'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('signup')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSignup(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      await signUp({
        username: email.trim(),
        password,
        options: {
          userAttributes: { email: email.trim() }
        }
      })

      setStep('verify')
      setMessage('Verification code sent to your email.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleVerify(e) {
    e.preventDefault()
    setLoading(true)

    try {
      await confirmSignUp({
        username: email.trim(),
        confirmationCode: code.trim()
      })

      setMessage('Account verified! You can now sign in.')
      setStep('done')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="signup-page">
      <section className="signup-showcase" aria-label="About Saywise">
        <a className="signup-brand" href="/login">
          <span className="signup-brand-mark" aria-hidden="true"><i /><i /><i /></span>
          Saywise
        </a>
        <div className="signup-showcase-copy">
          <span className="signup-kicker">YOUR WORDS, IN FOCUS</span>
          <h1>Turn every conversation into clarity.</h1>
          <p>Create your account and keep your transcripts, notes, and ideas together in one calm workspace.</p>
        </div>
        <span className="signup-showcase-footer">A clearer way to work with words.</span>
      </section>

      <section className="signup-content">
        <div className="signup-card">
          <span className="signup-eyebrow">GET STARTED</span>
          <h2>{step === 'signup' ? 'Create your account' : step === 'verify' ? 'Verify your email' : 'You’re all set'}</h2>
          <p className="signup-intro">{step === 'signup' ? 'Start your Saywise workspace in a few seconds.' : step === 'verify' ? 'Enter the code we sent to your email address.' : 'Your email has been verified. Sign in to continue.'}</p>

      {step === 'signup' && (
        <form className="signup-form" onSubmit={handleSignup}>
          <label htmlFor="signup-email">Email address</label>
          <input
            id="signup-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
          <label htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="new-password"
          />
          <button className="signup-submit" disabled={loading}>
            {loading ? 'Creating...' : 'Create account'}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
          <p className="signup-switch">Already have an account? <a href="/login">Sign in</a></p>
        </form>
      )}

      {step === 'verify' && (
        <form className="signup-form" onSubmit={handleVerify}>
          <label htmlFor="signup-code">Verification code</label>
          <input
            id="signup-code"
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="Enter your code"
            required
            autoComplete="one-time-code"
          />
          <button className="signup-submit" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify email'}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
        </form>
      )}

      {step === 'done' && (
        <button className="signup-submit" onClick={() => window.location.assign('/login')}>
          Go to sign in <span aria-hidden="true">→</span>
        </button>
      )}

          {message && <p className="signup-message" role="status">{message}</p>}
        </div>
        <p className="signup-legal">By creating an account, you agree to use Saywise responsibly.</p>
      </section>
    </main>
  )
}
