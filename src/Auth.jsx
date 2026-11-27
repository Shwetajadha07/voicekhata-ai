
import { useState } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import './Auth.css'

function Auth() {
  const [mode, setMode] = useState('login')
  const [shopName, setShopName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState('en')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')

    if (mode === 'register' && !shopName.trim()) {
      setError('Please enter your shop name.')
      return
    }

    if (password.length < 6 && mode !== 'reset') {
      setError('Password must contain at least 6 characters.')
      return
    }

    setLoading(true)

    try {
      if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        )

        await updateProfile(result.user, {
          displayName: shopName.trim()
        })

        await setDoc(
          doc(db, 'users', result.user.uid),
          {
            shopName: shopName.trim(),
            preferredLanguage: preferredLanguage
          },
          { merge: true }
        )

        setMessage('Account created successfully!')
      } else if (mode === 'login') {
        await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        )
      } else {
        await sendPasswordResetEmail(auth, email.trim())
        setMessage('Password reset link sent. Check your email.')
      }
    } catch (err) {
      const errors = {
        'auth/email-already-in-use': 'This email is already registered.',
        'auth/invalid-email': 'Please enter a valid email address.',
        'auth/invalid-credential': 'Incorrect email or password.',
        'auth/user-not-found': 'No account found with this email.',
        'auth/wrong-password': 'Incorrect password.',
        'auth/weak-password': 'Please choose a stronger password.',
        'auth/network-request-failed': 'Network error. Check your internet connection.',
        'auth/too-many-requests': 'Too many attempts. Please try again later.'
      }

      setError(errors[err.code] || err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">₹</div>
          <h1>VoiceKhata AI</h1>
          <p>Your smart voice-first business assistant</p>
        </div>

        <div className="auth-heading">
          <h2>
            {mode === 'login'
              ? 'Welcome back!'
              : mode === 'register'
                ? 'Create your account'
                : 'Reset your password'}
          </h2>
          <p>
            {mode === 'login'
              ? 'Sign in to manage your business.'
              : mode === 'register'
                ? 'Start managing your shop with VoiceKhata AI.'
                : 'Enter your email to receive a reset link.'}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <div className="auth-field">
                <label>Shop name</label>
                <input
                  type="text"
                  placeholder="Enter your shop name"
                  value={shopName}
                  onChange={e => setShopName(e.target.value)}
                  required
                />
              </div>

              <div className="auth-field">
                <label>Choose your preferred language</label>
                <select
                  value={preferredLanguage}
                  onChange={e => setPreferredLanguage(e.target.value)}
                  required
                >
                  <option value="en">English</option>
                  <option value="mr">मराठी (Marathi)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
            </>
          )}

          <div className="auth-field">
            <label>Email address</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          {mode !== 'reset' && (
            <div className="auth-field">
              <label>Password</label>
              <input
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>
          )}

          {mode === 'login' && (
            <button
              type="button"
              className="auth-forgot"
              onClick={() => {
                setMode('reset')
                setError('')
                setMessage('')
              }}
            >
              Forgot password?
            </button>
          )}

          {error && <div className="auth-error">{error}</div>}
          {message && <div className="auth-success">{message}</div>}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="auth-switch">
          {mode === 'login' ? (
            <>
              Don't have an account?{' '}
              <button onClick={() => {
                setMode('register')
                setError('')
                setMessage('')
              }}>
                Create account
              </button>
            </>
          ) : mode === 'register' ? (
            <>
              Already have an account?{' '}
              <button onClick={() => {
                setMode('login')
                setError('')
                setMessage('')
              }}>
                Sign in
              </button>
            </>
          ) : (
            <button onClick={() => {
              setMode('login')
              setError('')
              setMessage('')
            }}>
              Back to sign in
            </button>
          )}
        </div>

        <p className="auth-footer">
          Your business information is private to your account.
        </p>
      </div>
    </div>
  )
}

export default Auth

