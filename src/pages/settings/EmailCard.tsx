import { useEffect, useState, type FormEvent } from 'react'
import clsx from 'clsx'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, Mail } from 'lucide-react'
import { sendEmailCode, verifyEmailCode, type Profile } from '@/core/api/profile'
import { profileKey } from '@/core/hooks/useProfile'
import { toast } from '@/core/components/ui/toast'
import { useAuth } from '@/core/contexts/AuthContext'
import { useLang } from '@/core/i18n'
import { apiErrorText } from '@/core/i18n/errors'
import { useCoreT } from '@/core/i18n/useCoreT'
import s from './settings.module.scss'

const RESEND_SECONDS = 60

/**
 * Profile → Email: the account's email (a second way to sign in). Putting
 * one on (or changing it) takes a code sent to it; until the right code is
 * in, the account keeps what it had.
 */
export function EmailCard({ profile }: { profile: Profile | undefined }) {
  const t = useCoreT().profile
  const { lang } = useLang()
  const { user } = useAuth()
  const qc = useQueryClient()

  const linked = profile?.email ?? null
  // Typing a new email: shown when there is none yet, or after "Change".
  const [editing, setEditing] = useState(false)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)
  const [error, setError] = useState('')

  // The resend countdown, a second at a time.
  useEffect(() => {
    if (wait <= 0) return
    const id = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const send = useMutation({
    mutationFn: (to: string) => sendEmailCode(to),
    onSuccess: (_, to) => {
      setSentTo(to.trim().toLowerCase())
      setCode('')
      setError('')
      setWait(RESEND_SECONDS)
    },
    onError: (err) => setError(apiErrorText(err, lang)),
  })

  const verify = useMutation({
    mutationFn: () => verifyEmailCode(code.replace(/\s/g, '')),
    onSuccess: ({ email: verified }) => {
      qc.setQueryData<Profile>(profileKey(user?.id), (p) => (p ? { ...p, email: verified } : p))
      void qc.invalidateQueries({ queryKey: profileKey(user?.id) })
      setEditing(false)
      setSentTo(null)
      setEmail('')
      setCode('')
      setError('')
      toast(t.emailLinked, 'success')
    },
    onError: (err) => setError(apiErrorText(err, lang)),
  })

  function submitEmail(e: FormEvent) {
    e.preventDefault()
    if (email.trim() && !send.isPending) send.mutate(email)
  }

  function submitCode(e: FormEvent) {
    e.preventDefault()
    if (code.replace(/\s/g, '').length === 6 && !verify.isPending) verify.mutate()
  }

  const showForm = editing || !linked

  return (
    <section className={clsx(s.card, s.settingsCard)} aria-label={t.email}>
      <div className={s.cardHead}>
        <h2 className={s.h3}>{t.email}</h2>
      </div>
      <div className={s.pwForm}>
        {linked && !editing && (
          <div className={s.emailRow}>
            <Mail size={16} aria-hidden className={s.emailIcon} />
            <span className={s.emailValue}>{linked}</span>
            <span className={s.emailVerified}>
              <CircleCheck size={13} aria-hidden /> {t.emailVerified}
            </span>
            <button type="button" className={s.textBtn} onClick={() => setEditing(true)}>
              {t.emailChange}
            </button>
          </div>
        )}
        {!linked && !sentTo && <span className={s.hint}>{t.emailNone}</span>}

        {showForm && !sentTo && (
          <form className={s.field} onSubmit={submitEmail}>
            <div className={s.inputWrap}>
              <input
                className={s.input}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-label={t.email}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError('')
                }}
                maxLength={254}
              />
            </div>
            <div className={s.formActions}>
              {linked && (
                <button type="button" className={s.btnSecondary} onClick={() => setEditing(false)}>
                  {t.emailCancel}
                </button>
              )}
              <button
                type="submit"
                className={s.btnPrimary}
                disabled={!email.trim() || send.isPending}
                aria-busy={send.isPending || undefined}
              >
                {send.isPending ? t.emailSending : t.emailSend}
              </button>
            </div>
          </form>
        )}

        {sentTo && (
          <form className={s.field} onSubmit={submitCode}>
            <span className={s.hint}>{t.emailCodeSent(sentTo)}</span>
            <div className={s.inputWrap}>
              <input
                className={clsx(s.input, s.codeInput)}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                aria-label={t.emailCode}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/[^\d\s]/g, '').slice(0, 8))
                  setError('')
                }}
              />
            </div>
            <div className={s.formActions}>
              <button
                type="button"
                className={s.btnSecondary}
                disabled={wait > 0 || send.isPending}
                onClick={() => send.mutate(sentTo)}
              >
                {wait > 0 ? t.emailResendIn(wait) : t.emailResend}
              </button>
              <button
                type="submit"
                className={s.btnPrimary}
                disabled={code.replace(/\s/g, '').length !== 6 || verify.isPending}
                aria-busy={verify.isPending || undefined}
              >
                {verify.isPending ? t.emailConfirming : t.emailConfirm}
              </button>
            </div>
          </form>
        )}

        {error && (
          <div className={s.formError} role="alert">
            {error}
          </div>
        )}
      </div>
    </section>
  )
}
