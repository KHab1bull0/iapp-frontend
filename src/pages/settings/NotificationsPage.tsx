import { useEffect, useRef, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  BellOff,
  BellRing,
  Clock,
  ListChecks,
  MessageCircle,
  Monitor,
  RefreshCw,
  Repeat,
  Send,
  Share,
  Smartphone,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import {
  createTelegramLink,
  fetchDevices,
  fetchSettings,
  fetchTelegram,
  notificationKeys,
  removeTelegramBot,
  sendTest,
  setTelegramBot,
  updateSettings,
  type NotificationSettings,
  type PushDevice,
  type TelegramStatus,
} from '@/core/notifications/api'
import { deviceName } from '@/core/notifications/device'
import { usePushState } from '@/core/notifications/usePushState'
import { ListGroup, ListRow, ListSkeleton } from '@/core/components/ui/List'
import { Skeleton, SkeletonGroup } from '@/core/components/ui/Skeleton'
import { Switch } from '@/core/components/ui/Switch'
import { toast } from '@/core/components/ui/toast'
import { useDayLabel } from '@/core/hooks/useDayLabel'
import { useCoreT } from '@/core/i18n/useCoreT'
import { useLang } from '@/core/i18n'
import { apiErrorText } from '@/core/i18n/errors'
import { ymd } from '@/core/lib/format'
import { SettingsSubpage } from './SettingsSubpage'
import s from './settings.module.scss'

type Tone = 'on' | 'muted' | 'danger'

interface StatusProps {
  icon: LucideIcon
  tone: Tone
  title: string
  hint?: string
  steps?: string[]
  children?: ReactNode
}

/** Where push stands on this device, what (if anything) can be done, and the button to do it. */
function StatusCard({ icon: Icon, tone, title, hint, steps, children }: StatusProps) {
  return (
    <section className={clsx(s.card, s.settingsCard)} aria-label={title}>
      <div className={s.pushStatus}>
        <span className={clsx(s.pushIcon, s[`pushIcon_${tone}`])} aria-hidden>
          <Icon size={20} />
        </span>
        <div className={s.rowText}>
          <h2 className={s.h3}>{title}</h2>
          {hint && <div className={s.rowSub}>{hint}</div>}
        </div>
      </div>
      {steps && (
        <ol className={s.pushSteps}>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {children && <div className={s.pushActions}>{children}</div>}
    </section>
  )
}

/** A StatusCard while this device's push state is worked out: icon, two lines, a button. */
function StatusSkeleton() {
  return (
    <SkeletonGroup className={clsx(s.card, s.settingsCard)}>
      <div className={s.pushStatus}>
        <Skeleton width="var(--tile-lg)" height="var(--tile-lg)" radius="var(--radius-sm)" />
        <div className={s.statusSkeletonText}>
          <Skeleton width="50%" height="var(--lh-title)" />
          <Skeleton width="80%" height="var(--lh-meta)" />
        </div>
      </div>
      <div className={s.pushActions}>
        <Skeleton width={160} height="var(--control-md)" radius="var(--radius-md)" />
      </div>
    </SkeletonGroup>
  )
}

/**
 * Saves a short while after the last change rather than on every one: on a
 * desktop each typed digit is a complete, valid time, and each would be a PATCH.
 */
function TimeInput({ value, label, onCommit }: { value: string; label: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  function commit(next: string) {
    clearTimeout(timer.current)
    const hhmm = next.slice(0, 5)
    // Cleared or half-typed: fall back to the saved time instead of sending it.
    if (/^\d{2}:\d{2}$/.test(hhmm) && hhmm !== value) onCommit(hhmm)
    setDraft(null)
  }

  return (
    <div className={clsx(s.inputWrap, s.timeWrap)}>
      <input
        type="time"
        className={s.input}
        value={draft ?? value}
        aria-label={label}
        onChange={(e) => {
          const next = e.target.value
          setDraft(next)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => commit(next), 800)
        }}
        onBlur={() => draft !== null && commit(draft)}
      />
    </div>
  )
}

type Keys<V> = { [K in keyof NotificationSettings]: NotificationSettings[K] extends V ? K : never }[keyof NotificationSettings]

/** One module's reminders, each a switch: when they come is the shared active hours above. */
interface Group {
  title: string
  switches: { key: Keys<boolean>; icon: LucideIcon; title: string; hint: string }[]
}

function Reminders() {
  const t = useCoreT().notifications
  const qc = useQueryClient()
  const settings = useQuery({ queryKey: notificationKeys.settings, queryFn: fetchSettings })

  // Optimistic: a switch that waits for the network feels broken.
  const save = useMutation({
    mutationFn: (patch: Partial<NotificationSettings>) => updateSettings(patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: notificationKeys.settings })
      const prev = qc.getQueryData<NotificationSettings>(notificationKeys.settings)
      if (prev) qc.setQueryData(notificationKeys.settings, { ...prev, ...patch })
      return { prev }
    },
    onError: (_err, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(notificationKeys.settings, ctx.prev)
      toast(t.saveFailed, 'error')
    },
    onSuccess: (data) => qc.setQueryData(notificationKeys.settings, data),
  })

  if (settings.isPending) {
    // The heading, rows and footer it stands in for, so the page doesn't jump.
    return <ListSkeleton title rows={3} />
  }
  if (settings.isError) {
    return (
      <ListGroup title={t.reminders}>
        <ListRow icon={RefreshCw} title={t.loadFailed} onClick={() => void settings.refetch()} />
      </ListGroup>
    )
  }

  const data = settings.data
  const groups: Group[] = [
    {
      title: t.tasks,
      switches: [
        { key: 'tasksDigest', icon: ListChecks, title: t.tasksDigest, hint: t.tasksDigestHint },
        // Each task reminds by its own time and its own "remind before".
        { key: 'habitReminders', icon: Repeat, title: t.habitReminders, hint: t.habitRemindersHint },
      ],
    },
    {
      title: t.finance,
      switches: [{ key: 'financeReminder', icon: Wallet, title: t.financeReminder, hint: t.financeReminderHint }],
    },
  ]

  // The server refuses a window that ends before it starts; say why here instead.
  function saveTime(key: 'activeFrom' | 'activeUntil', value: string) {
    const next = { ...data, [key]: value }
    if (next.activeUntil < next.activeFrom) toast(t.rangeInvalid, 'error')
    else save.mutate({ [key]: value })
  }

  const hours = [
    { key: 'activeFrom', label: t.from },
    { key: 'activeUntil', label: t.until },
  ] as const

  return (
    <>
      <ListGroup title={t.general}>
        <ListRow icon={Clock} title={t.activeHours} subtitle={t.activeHoursHint} />
        {hours.map(({ key, label }) => (
          <ListRow
            key={key}
            title={label}
            trailing={
              <TimeInput value={data[key]} label={t.labelOf(t.activeHours, label)} onCommit={(v) => saveTime(key, v)} />
            }
          />
        ))}
      </ListGroup>
      {groups.map((group, i) => (
        <ListGroup
          key={group.title}
          title={group.title}
          footer={i === groups.length - 1 ? t.remindersFooter : undefined}
        >
          {group.switches.map(({ key, icon, title, hint }) => (
            <ListRow
              key={key}
              icon={icon}
              title={title}
              subtitle={hint}
              trailing={
                <Switch
                  checked={data[key]}
                  label={t.labelOf(group.title, title)}
                  onChange={(next) => save.mutate({ [key]: next })}
                />
              }
            />
          ))}
        </ListGroup>
      ))}
    </>
  )
}

/**
 * Telegram, beside push: every notification also comes to the user's own bot,
 * so it isn't lost among other apps' notifications. Works on any browser,
 * push or not. Three steps: the bot's token (made in @BotFather, checked by
 * the server), then the link that opens the bot to connect the chat (made
 * ahead, so the tap opens it directly: a window opened after a request is
 * blocked on phones; checked every few seconds until Start is pressed), then
 * connected, with a test.
 */
function TelegramCard({ status }: { status: TelegramStatus }) {
  const t = useCoreT().notifications
  const { lang } = useLang()
  const qc = useQueryClient()
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [waiting, setWaiting] = useState(false)
  const refresh = () => qc.invalidateQueries({ queryKey: notificationKeys.telegram })

  const link = useQuery({
    queryKey: notificationKeys.telegramLink,
    queryFn: createTelegramLink,
    enabled: !!status.bot && !status.linked,
    // The link holds for 15 minutes; a fresh one before then.
    staleTime: 10 * 60_000,
  })
  const save = useMutation({
    mutationFn: () => setTelegramBot(token.trim()),
    onSuccess: async () => {
      setToken('')
      qc.removeQueries({ queryKey: notificationKeys.telegramLink })
      await refresh()
    },
    onError: (err) => setError(apiErrorText(err, lang)),
  })
  const remove = useMutation({
    mutationFn: removeTelegramBot,
    onSuccess: async () => {
      setWaiting(false)
      qc.removeQueries({ queryKey: notificationKeys.telegramLink })
      await refresh()
      toast(t.telegramRemoved, 'success')
    },
    onError: () => toast(t.telegramFailed, 'error'),
  })
  const test = useMutation({
    mutationFn: () => sendTest(),
    onSuccess: () => toast(t.telegramSent, 'success'),
    onError: () => toast(t.testFailed, 'error'),
  })

  // Until Start is pressed in the bot: look again every few seconds.
  useEffect(() => {
    if (!waiting || status.linked) return
    const id = setInterval(() => void qc.invalidateQueries({ queryKey: notificationKeys.telegram }), 3000)
    return () => clearInterval(id)
  }, [waiting, status.linked, qc])

  const removeBtn = (
    <button type="button" className={s.pushSecondary} onClick={() => remove.mutate()} disabled={remove.isPending}>
      {t.telegramRemove}
    </button>
  )

  if (!status.bot) {
    return (
      <StatusCard icon={MessageCircle} tone="muted" title={t.telegram} hint={t.telegramHint} steps={t.telegramSteps}>
        <form
          className={s.telegramForm}
          onSubmit={(e) => {
            e.preventDefault()
            setError('')
            save.mutate()
          }}
        >
          <div className={s.inputWrap}>
            <input
              className={s.input}
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="123456:ABC…"
              aria-label={t.telegramToken}
              value={token}
              onChange={(e) => {
                setToken(e.target.value)
                setError('')
              }}
              maxLength={200}
            />
          </div>
          {error && (
            <div className={s.formError} role="alert">
              {error}
            </div>
          )}
          <button type="submit" className={s.pushPrimary} disabled={!token.trim() || save.isPending}>
            {save.isPending ? t.telegramSaving : t.telegramSave}
          </button>
        </form>
      </StatusCard>
    )
  }
  if (status.linked) {
    return (
      <StatusCard icon={MessageCircle} tone="on" title={t.telegramOn} hint={t.telegramOnHint(status.bot)}>
        <button type="button" className={s.pushSecondary} onClick={() => test.mutate()} disabled={test.isPending}>
          <Send size={16} aria-hidden /> {test.isPending ? t.testing : t.telegramTest}
        </button>
        {removeBtn}
      </StatusCard>
    )
  }
  return (
    <StatusCard
      icon={MessageCircle}
      tone="muted"
      title={`${t.telegram} · ${t.telegramBot(status.bot)}`}
      hint={waiting ? t.telegramWaiting : t.telegramLinkHint}
    >
      <a
        className={clsx(s.pushPrimary, !link.data && s.linkDisabled)}
        href={link.data?.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!link.data || undefined}
        onClick={() => setWaiting(true)}
      >
        <MessageCircle size={16} aria-hidden /> {t.telegramConnect}
      </a>
      {removeBtn}
    </StatusCard>
  )
}

const PHONES = /iPhone|iPad|Android/

function Devices() {
  const t = useCoreT().notifications
  const dayLabel = useDayLabel()
  const devices = useQuery({ queryKey: notificationKeys.devices, queryFn: fetchDevices })

  // Nothing to show until there is a device; the status card above already says how to add this one.
  if (!devices.data?.length) return null

  const delivered = (d: PushDevice) => {
    if (!d.lastSuccessAt) return t.neverDelivered
    const at = new Date(d.lastSuccessAt)
    return t.lastDelivered(`${dayLabel(ymd(at))}, ${at.toTimeString().slice(0, 5)}`)
  }

  return (
    <ListGroup title={t.devices}>
      {devices.data.map((d) => {
        const name = deviceName(d.userAgent) || t.unknownDevice
        return <ListRow key={d.id} icon={PHONES.test(name) ? Smartphone : Monitor} title={name} subtitle={delivered(d)} />
      })}
    </ListGroup>
  )
}

export function NotificationsPage() {
  const tc = useCoreT()
  const t = tc.notifications
  const push = usePushState()
  const telegram = useQuery({ queryKey: notificationKeys.telegram, queryFn: fetchTelegram })
  const telegramLinked = !!telegram.data?.linked

  async function handleEnable() {
    try {
      const permission = await push.enable()
      if (permission === 'granted') toast(t.enabled, 'success')
      // 'denied' redraws the page as the blocked state; nothing to add.
      else if (permission === 'default') toast(t.dismissed, 'error')
    } catch {
      toast(t.enableFailed, 'error')
    }
  }

  async function handleDisable() {
    try {
      await push.disable()
      toast(t.disabled, 'success')
    } catch {
      toast(t.disableFailed, 'error')
    }
  }

  const test = useMutation({
    mutationFn: () => sendTest(),
    onSuccess: (sent) => (sent > 0 ? toast(t.testSent(sent), 'success') : toast(t.testNone, 'error')),
    onError: (err) => {
      const status = (err as { response?: { status?: number } }).response?.status
      toast(status === 503 ? t.notConfiguredTitle : t.testFailed, 'error')
    },
  })

  const telegramCard = telegram.data ? <TelegramCard status={telegram.data} /> : null

  let body: ReactNode
  switch (push.state) {
    case 'loading':
      body = <StatusSkeleton />
      break
    case 'error':
      body = (
        <StatusCard icon={BellOff} tone="muted" title={t.loadFailed}>
          <button type="button" className={s.pushSecondary} onClick={() => void push.retry()}>
            <RefreshCw size={16} aria-hidden /> {tc.common.retry}
          </button>
        </StatusCard>
      )
      break
    case 'unsupported':
      body = (
        <>
          <StatusCard icon={BellOff} tone="muted" title={t.unsupportedTitle} hint={t.unsupportedHint} />
          {telegramCard}
          {telegramLinked && <Reminders />}
        </>
      )
      break
    case 'ios-needs-install':
      body = (
        <>
          <StatusCard icon={Share} tone="muted" title={t.iosTitle} hint={t.iosHint} steps={t.iosSteps} />
          {telegramCard}
          {telegramLinked && <Reminders />}
        </>
      )
      break
    case 'not-configured':
      body = (
        <>
          <StatusCard icon={BellOff} tone="muted" title={t.notConfiguredTitle} hint={t.notConfiguredHint} />
          {telegramCard}
          {telegramLinked && <Reminders />}
        </>
      )
      break
    case 'denied':
      body = (
        <>
          <StatusCard icon={BellOff} tone="danger" title={t.deniedTitle} hint={t.deniedHint} steps={t.deniedSteps} />
          {telegramCard}
          {telegramLinked && <Reminders />}
          <Devices />
        </>
      )
      break
    case 'off':
      body = (
        <>
          <StatusCard icon={Bell} tone="muted" title={t.off} hint={t.offHint}>
            <button type="button" className={s.pushPrimary} onClick={handleEnable} disabled={push.busy}>
              <Bell size={16} aria-hidden /> {push.busy ? t.enabling : t.enable}
            </button>
          </StatusCard>
          {telegramCard}
          {telegramLinked && <Reminders />}
          <Devices />
        </>
      )
      break
    case 'on':
      body = (
        <>
          <StatusCard icon={BellRing} tone="on" title={t.on} hint={t.onHint}>
            <button
              type="button"
              className={s.pushSecondary}
              onClick={() => test.mutate()}
              disabled={test.isPending}
            >
              <Send size={16} aria-hidden /> {test.isPending ? t.testing : t.test}
            </button>
            <button type="button" className={s.pushSecondary} onClick={handleDisable} disabled={push.busy}>
              {push.busy ? t.disabling : t.disable}
            </button>
          </StatusCard>
          {telegramCard}
          <Reminders />
          <Devices />
        </>
      )
      break
  }

  return (
    <SettingsSubpage title={tc.settings.notifications} description={tc.settings.notificationsSub}>
      {body}
    </SettingsSubpage>
  )
}
