import { useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, MessageCircle, Mic, Settings2 } from 'lucide-react'
import {
  ASSISTANT_MODELS,
  INSTRUCTIONS_MAX,
  assistantKeys,
  fetchAssistantKey,
  fetchAssistantSettings,
  fetchVoiceKey,
  removeAssistantKey,
  removeVoiceKey,
  setAssistantKey,
  setAssistantModel,
  setVoiceKey,
  updateAssistantSettings,
  type AssistantKey,
  type AssistantModel,
  type AssistantSettings,
  type VoiceKey,
} from '@/core/assistant/api'
import { fetchTelegram, notificationKeys } from '@/core/notifications/api'
import { Sheet } from '@/core/components/ui/Sheet'
import { Switch } from '@/core/components/ui/Switch'
import { toast } from '@/core/components/ui/toast'
import { useCoreT } from '@/core/i18n/useCoreT'
import { useLang } from '@/core/i18n'
import { apiErrorText } from '@/core/i18n/errors'
import { SettingsSubpage } from './SettingsSubpage'
import { StatusCard, StatusSkeleton } from './StatusCard'
import { AssistantMemory } from './AssistantMemory'
import s from './settings.module.scss'

/** A list that opens downwards: the names don't fit side by side on a phone. */
function ModelPicker({ value, onChange }: { value: AssistantModel; onChange: (m: AssistantModel) => void }) {
  const t = useCoreT().assistant
  return (
    <div className={clsx(s.inputWrap, s.modelPick)}>
      <select
        className={s.input}
        aria-label={t.model}
        value={value}
        onChange={(e) => onChange(e.target.value as AssistantModel)}
      >
        {ASSISTANT_MODELS.map((m) => (
          <option key={m} value={m}>
            {t.models[m]}
          </option>
        ))}
      </select>
    </div>
  )
}

/** A secret's field, its error, the note on how it is kept, and Save: the server checks it first. */
function SecretForm({
  label,
  placeholder,
  maxLength,
  save,
  children,
  onCancel,
}: {
  label: string
  placeholder: string
  maxLength: number
  save: (key: string) => Promise<unknown>
  children?: ReactNode
  onCancel?: () => void
}) {
  const t = useCoreT().assistant
  const { lang } = useLang()
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const mutation = useMutation({
    mutationFn: () => save(key.trim()),
    onSuccess: () => {
      setKey('')
      onCancel?.()
    },
    onError: (err) => setError(apiErrorText(err, lang)),
  })

  return (
    <form
      className={s.telegramForm}
      onSubmit={(e) => {
        e.preventDefault()
        setError('')
        mutation.mutate()
      }}
    >
      <div className={s.inputWrap}>
        <input
          className={s.input}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          aria-label={label}
          value={key}
          onChange={(e) => {
            setKey(e.target.value)
            setError('')
          }}
          maxLength={maxLength}
        />
      </div>
      {error && (
        <div className={s.formError} role="alert">
          {error}
        </div>
      )}
      {children}
      <div className={s.rowSub}>{t.keyNote}</div>
      <button type="submit" className={s.pushPrimary} disabled={!key.trim() || mutation.isPending}>
        {mutation.isPending ? t.saving : t.save}
      </button>
      {onCancel && (
        <button type="button" className={s.pushSecondary} onClick={onCancel}>
          {t.cancel}
        </button>
      )}
    </form>
  )
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className={s.pushSteps}>
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  )
}

/** The Anthropic key: the field with the model when there is none (or it is being replaced). */
function AnthropicKey({ status }: { status: AssistantKey }) {
  const t = useCoreT().assistant
  const qc = useQueryClient()
  const [model, setModel] = useState<AssistantModel>(status.model)
  const [replacing, setReplacing] = useState(false)
  const changeModel = useMutation({
    mutationFn: (m: AssistantModel) => setAssistantModel(m),
    onSuccess: (next) => {
      qc.setQueryData(assistantKeys.key, next)
      toast(t.modelSaved, 'success')
    },
    onError: () => toast(t.failed, 'error'),
  })
  const remove = useMutation({
    mutationFn: () => removeAssistantKey(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: assistantKeys.key })
      toast(t.removed, 'success')
    },
    onError: () => toast(t.failed, 'error'),
  })
  const save = async (key: string) => qc.setQueryData(assistantKeys.key, await setAssistantKey(key, model))

  if (!status.set || replacing) {
    return (
      <>
        {!status.set && <Steps steps={t.steps} />}
        <SecretForm
          label={t.keyLabel}
          placeholder="sk-ant-…"
          maxLength={320}
          save={save}
          onCancel={replacing ? () => setReplacing(false) : undefined}
        >
          <ModelPicker value={model} onChange={setModel} />
        </SecretForm>
      </>
    )
  }
  return (
    <>
      <div className={s.rowSub}>{t.onHint(status.last4 ?? '')}</div>
      <ModelPicker value={status.model} onChange={(m) => changeModel.mutate(m)} />
      <div className={s.sheetActions}>
        <button type="button" className={s.pushSecondary} onClick={() => setReplacing(true)}>
          {t.replace}
        </button>
        <button type="button" className={s.pushSecondary} onClick={() => remove.mutate()} disabled={remove.isPending}>
          {t.remove}
        </button>
      </div>
    </>
  )
}

/**
 * The user's own instructions to their agent: free text under the app's
 * rules, with a few examples that add their line on a tap.
 */
function Instructions({ saved }: { saved: string }) {
  const t = useCoreT().assistant
  const qc = useQueryClient()
  // Mounted with the saved text already loaded (see AiSheet), so it starts from it.
  const [text, setText] = useState(saved)
  const save = useMutation({
    mutationFn: () => updateAssistantSettings({ instructions: text.trim() }),
    onSuccess: (next) => {
      qc.setQueryData(assistantKeys.settings, next)
      toast(t.instructionsSaved, 'success')
    },
    onError: () => toast(t.failed, 'error'),
  })
  const add = (line: string) =>
    setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n${line}` : line).slice(0, INSTRUCTIONS_MAX))

  return (
    <form
      className={s.telegramForm}
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <div className={s.rowSub}>{t.instructionsHint}</div>
      <textarea
        className={s.instructionsArea}
        aria-label={t.instructionsLabel}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={INSTRUCTIONS_MAX}
        rows={5}
      />
      <div className={s.examples}>
        {t.instructionsExamples.map((ex) => (
          <button key={ex} type="button" className={s.example} onClick={() => add(ex)}>
            + {ex}
          </button>
        ))}
      </div>
      <div className={s.counter}>
        {text.length} / {INSTRUCTIONS_MAX}
      </div>
      <button type="submit" className={s.pushPrimary} disabled={save.isPending || text.trim() === saved.trim()}>
        {t.instructionsSave}
      </button>
    </form>
  )
}

/** Everything the assistant is set up with, a layer below the page: the key, the model, my instructions. */
function AiSheet({
  open,
  onOpenChange,
  status,
  settings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: AssistantKey
  settings: AssistantSettings
}) {
  const t = useCoreT().assistant
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t.aiSheet} description={t.hint} desktop="panel">
      <section className={s.sheetSection}>
        <h3 className={s.h3}>{t.key}</h3>
        <AnthropicKey status={status} />
      </section>
      {status.set && (
        <section className={s.sheetSection}>
          <h3 className={s.h3}>{t.instructions}</h3>
          <Instructions saved={settings.instructions} />
        </section>
      )}
    </Sheet>
  )
}

/** The VoiceLab key, a layer below the page. */
function VoiceSheet({
  open,
  onOpenChange,
  status,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: VoiceKey
}) {
  const t = useCoreT().assistant
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: () => removeVoiceKey(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: assistantKeys.voiceKey })
      toast(t.removed, 'success')
    },
    onError: () => toast(t.failed, 'error'),
  })
  const save = async (key: string) => qc.setQueryData(assistantKeys.voiceKey, await setVoiceKey(key))

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t.voiceSheet} description={t.voiceHint} desktop="panel">
      <section className={s.sheetSection}>
        <h3 className={s.h3}>{t.key}</h3>
        {status.set ? (
          <>
            <div className={s.rowSub}>{t.voiceSummary(status.last4 ?? '')}</div>
            <div className={s.sheetActions}>
              <button
                type="button"
                className={s.pushSecondary}
                onClick={() => remove.mutate()}
                disabled={remove.isPending}
              >
                {t.voiceRemove}
              </button>
            </div>
          </>
        ) : (
          <>
            <Steps steps={t.voiceSteps} />
            <SecretForm label={t.voiceKeyLabel} placeholder="vlk_live_…" maxLength={240} save={save} />
          </>
        )}
      </section>
    </Sheet>
  )
}

/** A switch with its words, across the card. */
function Toggle({
  label,
  text,
  checked,
  disabled,
  onChange,
}: {
  label: string
  /** The words beside it; "On" when left out. */
  text?: string
  checked: boolean
  disabled: boolean
  onChange: (next: boolean) => void
}) {
  const t = useCoreT().assistant
  return (
    <div className={s.telegramToggle}>
      <span>{text ?? t.onLabel}</span>
      <Switch checked={checked} label={label} disabled={disabled} onChange={onChange} />
    </div>
  )
}

function ConfigureButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  const t = useCoreT().assistant
  return (
    <button type="button" className={s.pushSecondary} aria-label={label} onClick={onClick} disabled={disabled}>
      <Settings2 size={16} aria-hidden /> {t.configure}
    </button>
  )
}

/**
 * The assistant and its voice notes, each switched on or off right here (the
 * keys stay, so nothing is lost and nothing is paid for while off); what
 * they are set up with opens a layer below, from Configure.
 */
export function AssistantPage() {
  const tc = useCoreT()
  const t = tc.assistant
  const qc = useQueryClient()
  const key = useQuery({ queryKey: assistantKeys.key, queryFn: fetchAssistantKey })
  const voice = useQuery({ queryKey: assistantKeys.voiceKey, queryFn: fetchVoiceKey })
  const settings = useQuery({ queryKey: assistantKeys.settings, queryFn: fetchAssistantSettings })
  const telegram = useQuery({ queryKey: notificationKeys.telegram, queryFn: fetchTelegram })
  const [sheet, setSheet] = useState<'ai' | 'voice' | null>(null)
  const toggle = useMutation({
    mutationFn: (patch: Partial<AssistantSettings>) => updateAssistantSettings(patch),
    onSuccess: (next) => qc.setQueryData(assistantKeys.settings, next),
    onError: () => toast(t.failed, 'error'),
  })

  if (!key.data || !voice.data || !settings.data) {
    return (
      <SettingsSubpage title={tc.settings.assistant} description={tc.settings.assistantSub}>
        <StatusSkeleton />
      </SettingsSubpage>
    )
  }
  const ai = key.data
  const prefs = settings.data
  const aiOn = ai.set && prefs.enabled
  const voiceReady = ai.set && voice.data.set
  const voiceOn = voiceReady && prefs.voiceEnabled

  return (
    <SettingsSubpage title={tc.settings.assistant} description={tc.settings.assistantSub}>
      <StatusCard
        icon={Bot}
        tone={aiOn ? 'on' : 'muted'}
        title={t.title}
        hint={!ai.set ? t.notSet : !prefs.enabled ? t.aiOffHint : t.aiSummary(ai.last4 ?? '', t.models[ai.model])}
      >
        <Toggle
          label={t.title}
          checked={aiOn}
          disabled={!ai.set || toggle.isPending}
          onChange={(enabled) => toggle.mutate({ enabled })}
        />
        {ai.set && telegram.data?.linked === false && (
          <Link className={s.pushPrimary} to="/settings/notifications">
            <MessageCircle size={16} aria-hidden /> {t.linkTelegram}
          </Link>
        )}
        <ConfigureButton label={t.configureAi} onClick={() => setSheet('ai')} />
      </StatusCard>

      <StatusCard
        icon={Mic}
        tone={voiceOn ? 'on' : 'muted'}
        title={t.voice}
        hint={
          !ai.set
            ? t.voiceNeedsAi
            : !voice.data.set
              ? t.notSet
              : !prefs.voiceEnabled
                ? t.voiceOffHint
                : t.voiceSummary(voice.data.last4 ?? '')
        }
      >
        <Toggle
          label={t.voice}
          checked={voiceOn}
          disabled={!voiceReady || toggle.isPending}
          onChange={(voiceEnabled) => toggle.mutate({ voiceEnabled })}
        />
        <Toggle
          label={t.voiceRepliesLabel}
          text={t.voiceRepliesLabel}
          checked={voiceOn && prefs.voiceReplies}
          disabled={!voiceOn || toggle.isPending}
          onChange={(voiceReplies) => toggle.mutate({ voiceReplies })}
        />
        <div className={clsx(s.rowSub, s.toggleHint)}>{t.voiceRepliesHint}</div>
        <ConfigureButton label={t.configureVoice} onClick={() => setSheet('voice')} disabled={!ai.set} />
      </StatusCard>

      {ai.set && <AssistantMemory />}

      <AiSheet open={sheet === 'ai'} onOpenChange={(o) => setSheet(o ? 'ai' : null)} status={ai} settings={prefs} />
      <VoiceSheet open={sheet === 'voice'} onOpenChange={(o) => setSheet(o ? 'voice' : null)} status={voice.data} />
    </SettingsSubpage>
  )
}
