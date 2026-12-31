import { useEffect, useState, type FormEvent } from 'react'
import clsx from 'clsx'
import { useNavigate } from 'react-router-dom'
import { LayoutGrid } from 'lucide-react'
import api from '@/core/api/axios'
import { useAuth } from '@/core/contexts/AuthContext'
import { useLang, type Lang } from '@/core/i18n'
import { useCoreT } from '@/core/i18n/useCoreT'
import { apiErrorText } from '@/core/i18n/errors'
import { PasswordInput } from '@/core/components/ui/PasswordInput'
import s from './AuthPage.module.scss'

type Mode = 'login' | 'register'

/** Each language named in itself, so it can be found before signing in. */
const LANGUAGE_NAMES: Record<Lang, string> = { uz: "O'zbekcha", en: 'English' }

export function AuthPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  // Signing up also asks a name and an email; then the code sent to it.
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const { login } = useAuth()
  const { lang, setLang } = useLang()
  const t = useCoreT()
  const navigate = useNavigate()

  // The resend countdown, a second at a time.
  useEffect(() => {
    if (wait <= 0) return
    const id = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  /** Runs a request with the busy state and the error line around it. */
  async function run(request: () => Promise<void>) {
    setError('')
    setLoading(true)
    try {
      await request()
    } catch (err) {
      setError(apiErrorText(err, lang))
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      if (mode === 'login') {
        const { data } = await api.post<{ access_token: string }>('/auth/login', { username, password })
        login(data.access_token)
        navigate('/', { replace: true })
        return
      }
      // Sign-up, step one: the form; a code goes to the email.
      await api.post('/auth/register/start', { displayName, username, email, password })
      setCodeSentTo(email.trim().toLowerCase())
      setCode('')
      setWait(60)
    })
  }

  // Sign-up, step two: the right code makes the account and signs it in.
  function handleCode(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      const { data } = await api.post<{ access_token: string }>('/auth/register/verify', {
        email: codeSentTo,
        code: code.replace(/\s/g, ''),
      })
      login(data.access_token)
      navigate('/', { replace: true })
    })
  }

  function resend() {
    void run(async () => {
      await api.post('/auth/register/start', { displayName, username, email, password })
      setWait(60)
    })
  }

  function switchMode() {
    setMode((m) => (m === 'login' ? 'register' : 'login'))
    setError('')
    setCodeSentTo(null)
  }

  const isLogin = mode === 'login'

  return (
    <div className={s.authPage}>
      <div className={s.langSwitch} role="radiogroup" aria-label={t.preferences.appLanguage}>
        {(Object.keys(LANGUAGE_NAMES) as Lang[]).map((value) => (
          <button
            key={value}
            role="radio"
            lang={value}
            aria-checked={lang === value}
            className={clsx(s.langOption, lang === value && s.active)}
            onClick={() => setLang(value)}
          >
            {LANGUAGE_NAMES[value]}
          </button>
        ))}
      </div>
      <div className={s.authBrand}>
        <div className={s.logoMark}>
          <LayoutGrid size={18} />
        </div>
        <span className={s.authBrandName}>Marqum</span>
      </div>

      <div className={s.authCard}>
        <h1 className={s.authTitle}>{isLogin ? t.auth.welcomeBack : t.auth.createAccount}</h1>
        <p className={s.authSub}>
          {isLogin ? t.auth.signInSub : t.auth.registerSub}
        </p>

        <div className={s.tabs}>
          <button
            className={clsx(s.tab, isLogin && s.active)}
            onClick={() => { setMode('login'); setError('') }}
          >
            {t.auth.signIn}
          </button>
          <button
            className={clsx(s.tab, !isLogin && s.active)}
            onClick={() => { setMode('register'); setError('') }}
          >
            {t.auth.register}
          </button>
        </div>

        {codeSentTo ? (
          // Step two: the code from the email.
          <form onSubmit={handleCode} className={s.authForm}>
            <p className={s.authSub}>{t.auth.codeSent(codeSentTo)}</p>
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.auth.code}</span>
              <div className={s.inputWrap}>
                <input
                  className={clsx(s.input, s.codeInput)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d\s]/g, '').slice(0, 8))}
                  required
                />
              </div>
            </label>

            {error && <div className={s.authError} role="alert">{error}</div>}

            <button
              type="submit"
              className={s.btnPrimary}
              disabled={loading || code.replace(/\s/g, '').length !== 6}
              aria-busy={loading || undefined}
            >
              {loading ? t.auth.wait : t.auth.confirm}
            </button>
            <div className={s.codeActions}>
              <button type="button" className={s.linkBtn} onClick={() => setCodeSentTo(null)}>
                {t.auth.changeEmail}
              </button>
              <button type="button" className={s.linkBtn} disabled={wait > 0 || loading} onClick={resend}>
                {wait > 0 ? t.auth.resendIn(wait) : t.auth.resend}
              </button>
            </div>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className={s.authForm}>
          {!isLogin && (
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.auth.name}</span>
              <div className={s.inputWrap}>
                <input
                  className={s.input}
                  placeholder={t.auth.namePlaceholder}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  autoComplete="name"
                  required
                  maxLength={100}
                />
              </div>
            </label>
          )}
          <label className={s.field}>
            <span className={s.fieldLabel}>{isLogin ? t.auth.usernameOrEmail : t.auth.username}</span>
            <div className={s.inputWrap}>
              <input
                className={s.input}
                placeholder={isLogin ? t.auth.usernameOrEmailPlaceholder : t.auth.newUsernamePlaceholder}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
                minLength={3}
              />
            </div>
          </label>

          {!isLogin && (
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.auth.email}</span>
              <div className={s.inputWrap}>
                <input
                  className={s.input}
                  type="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </div>
            </label>
          )}

          <label className={s.field}>
            <span className={s.fieldLabel}>{t.auth.password}</span>
            <div className={s.inputWrap}>
              <PasswordInput
                className={s.input}
                placeholder={isLogin ? t.auth.passwordPlaceholder : t.auth.newPasswordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={4}
              />
            </div>
          </label>

          {error && <div className={s.authError} role="alert">{error}</div>}

          <button type="submit" className={s.btnPrimary} disabled={loading} aria-busy={loading || undefined}>
            {loading ? t.auth.wait : isLogin ? t.auth.signIn : t.auth.continue}
          </button>
        </form>
        )}

        <p className={s.authSwitch}>
          {isLogin ? t.auth.noAccount : t.auth.haveAccount}{' '}
          <button type="button" onClick={switchMode}>
            {isLogin ? t.auth.register : t.auth.signIn}
          </button>
        </p>
      </div>
    </div>
  )
}
