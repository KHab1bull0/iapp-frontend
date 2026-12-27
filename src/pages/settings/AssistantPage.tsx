import { useState } from 'react'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, MessageCircle, Mic, NotebookPen } from 'lucide-react'
import {
  ASSISTANT_MODELS,
  INSTRUCTIONS_MAX,
  assistantKeys,
  fetchInstructions,
  saveInstructions,
  fetchAssistantKey,
  fetchVoiceKey,
  removeAssistantKey,
  removeVoiceKey,
  setAssistantKey,
  setAssistantModel,
  setVoiceKey,
  type AssistantKey,
  type VoiceKey,
  type AssistantModel,
} from '@/core/assistant/api'
import { fetchTelegram, notificationKeys } from '@/core/notifications/api'
import { toast } from '@/core/components/ui/toast'
import { useCoreT } from '@/core/i18n/useCoreT'
import { useLang } from '@/core/i18n'
import { apiErrorText } from '@/core/i18n/errors'
import { SettingsSubpage } from './SettingsSubpage'
import { StatusCard, StatusSkeleton } from './StatusCard'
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

/** The key and the model; the server checks the key with Anthropic before keeping it. */
function KeyForm({ model: initial, onCancel }: { model: AssistantModel; onCancel?: () => void }) {
  const t = useCoreT().assistant
  const { lang } = useLang()
  const qc = useQueryClient()
  const [key, setKey] = useState('')
  const [model, setModel] = useState<AssistantModel>(initial)
  const [error, setError] = useState('')
  const save = useMutation({
    mutationFn: () => setAssistantKey(key.trim(), model),
    onSuccess: (status) => {
      setKey('')
      qc.setQueryData(assistantKeys.key, status)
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
        save.mutate()
      }}
    >
      <div className={s.inputWrap}>
        <input
          className={s.input}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="sk-ant-…"
          aria-label={t.keyLabel}
          value={key}
          onChange={(e) => {
            setKey(e.target.value)
            setError('')
          }}
          maxLength={320}
        />
      </div>
      {error && (
        <div className={s.formError} role="alert">
          {error}
        </div>
      )}
      <ModelPicker value={model} onChange={setModel} />
      <div className={s.rowSub}>{t.keyNote}</div>
      <button type="submit" className={s.pushPrimary} disabled={!key.trim() || save.isPending}>
        {save.isPending ? t.saving : t.save}
      </button>
      {onCancel && (
        <button type="button" className={s.pushSecondary} onClick={onCancel}>
          {t.cancel}
        </button>
      )}
    </form>
  )
}

/**
 * The assistant on the user's own Anthropic key (BYOK): with none yet, how to
 * get one and the field for it; with one, its last four, the model, and
 * whether Telegram (where it is talked to) is linked.
 */
function AssistantCard({ status, telegramLinked }: { status: AssistantKey; telegramLinked: boolean | null }) {
  const t = useCoreT().assistant
  const qc = useQueryClient()
  const [replacing, setReplacing] = useState(false)
  const model = useMutation({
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
      setReplacing(false)
      await qc.invalidateQueries({ queryKey: assistantKeys.key })
      toast(t.removed, 'success')
    },
    onError: () => toast(t.failed, 'error'),
  })

  if (!status.set) {
    return (
      <StatusCard icon={Bot} tone="muted" title={t.title} hint={t.hint} steps={t.steps}>
        <KeyForm model={status.model} />
      </StatusCard>
    )
  }
  if (replacing) {
    return (
      <StatusCard icon={Bot} tone="muted" title={t.replace}>
        <KeyForm model={status.model} onCancel={() => setReplacing(false)} />
      </StatusCard>
    )
  }
  return (
    <StatusCard icon={Bot} tone="on" title={t.on} hint={t.onHint(status.last4 ?? '')}>
      <ModelPicker value={status.model} onChange={(m) => model.mutate(m)} />
      {telegramLinked === false && (
        <Link className={s.pushPrimary} to="/settings/notifications">
          <MessageCircle size={16} aria-hidden /> {t.linkTelegram}
        </Link>
      )}
      <button type="button" className={s.pushSecondary} onClick={() => setReplacing(true)}>
        {t.replace}
      </button>
      <button type="button" className={s.pushSecondary} onClick={() => remove.mutate()} disabled={remove.isPending}>
        {t.remove}
      </button>
    </StatusCard>
  )
}

/**
 * Voice notes to the bot, heard by VoiceLab on the user's own key (BYOK):
 * with none yet, how to get one and its field; with one, its last four.
 */
function VoiceCard({ status }: { status: VoiceKey }) {
  const t = useCoreT().assistant
  const { lang } = useLang()
  const qc = useQueryClient()
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const save = useMutation({
    mutationFn: () => setVoiceKey(key.trim()),
    onSuccess: (next) => {
      setKey('')
      qc.setQueryData(assistantKeys.voiceKey, next)
    },
    onError: (err) => setError(apiErrorText(err, lang)),
  })
  const remove = useMutation({
    mutationFn: () => removeVoiceKey(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: assistantKeys.voiceKey })
      toast(t.removed, 'success')
    },
    onError: () => toast(t.failed, 'error'),
  })

  if (status.set) {
    return (
      <StatusCard icon={Mic} tone="on" title={t.voiceOn} hint={t.voiceOnHint(status.last4 ?? '')}>
        <button type="button" className={s.pushSecondary} onClick={() => remove.mutate()} disabled={remove.isPending}>
          {t.voiceRemove}
        </button>
      </StatusCard>
    )
  }
  return (
    <StatusCard icon={Mic} tone="muted" title={t.voice} hint={t.voiceHint} steps={t.voiceSteps}>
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
            placeholder="vlk_live_…"
            aria-label={t.voiceKeyLabel}
            value={key}
            onChange={(e) => {
              setKey(e.target.value)
              setError('')
            }}
            maxLength={240}
          />
        </div>
        {error && (
          <div className={s.formError} role="alert">
            {error}
          </div>
        )}
        <div className={s.rowSub}>{t.keyNote}</div>
        <button type="submit" className={s.pushPrimary} disabled={!key.trim() || save.isPending}>
          {save.isPending ? t.saving : t.save}
        </button>
      </form>
    </StatusCard>
  )
}

/**
 * The user's own instructions to their agent: free text under the app's
 * rules, with a few examples that add their line on a tap.
 */
function InstructionsCard({ saved }: { saved: string }) {
  const t = useCoreT().assistant
  const qc = useQueryClient()
  // Mounted once the saved text is loaded (see AssistantPage), so it starts from it.
  const [text, setText] = useState(saved)
  const save = useMutation({
    mutationFn: () => saveInstructions(text.trim()),
    onSuccess: (next) => {
      qc.setQueryData(assistantKeys.instructions, next)
      toast(t.instructionsSaved, 'success')
    },
    onError: () => toast(t.failed, 'error'),
  })
  const add = (line: string) =>
    setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n${line}` : line).slice(0, INSTRUCTIONS_MAX))

  return (
    <StatusCard icon={NotebookPen} tone="muted" title={t.instructions} hint={t.instructionsHint}>
      <form
        className={s.telegramForm}
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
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
        <button
          type="submit"
          className={s.pushPrimary}
          disabled={save.isPending || text.trim() === saved.trim()}
        >
          {t.instructionsSave}
        </button>
      </form>
    </StatusCard>
  )
}

export function AssistantPage() {
  const t = useCoreT().settings
  const key = useQuery({ queryKey: assistantKeys.key, queryFn: fetchAssistantKey })
  const telegram = useQuery({ queryKey: notificationKeys.telegram, queryFn: fetchTelegram })
  // Voice notes go to the assistant, so they matter once it is on.
  const voice = useQuery({ queryKey: assistantKeys.voiceKey, queryFn: fetchVoiceKey, enabled: !!key.data?.set })
  const instructions = useQuery({
    queryKey: assistantKeys.instructions,
    queryFn: fetchInstructions,
    enabled: !!key.data?.set,
  })
  return (
    <SettingsSubpage title={t.assistant} description={t.assistantSub}>
      {key.data ? (
        <>
          <AssistantCard status={key.data} telegramLinked={telegram.data ? telegram.data.linked : null} />
          {key.data.set && instructions.data !== undefined && <InstructionsCard saved={instructions.data} />}
          {key.data.set && voice.data && <VoiceCard status={voice.data} />}
        </>
      ) : (
        <StatusSkeleton />
      )}
    </SettingsSubpage>
  )
}
