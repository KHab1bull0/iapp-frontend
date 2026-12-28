import api from '@/core/api/axios'

/** The models a user can pick; the server keeps the same list. */
export const ASSISTANT_MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'] as const
export type AssistantModel = (typeof ASSISTANT_MODELS)[number]

/** set: the user's own Anthropic key is kept (sealed); only its last four are ever shown. */
export interface AssistantKey {
  set: boolean
  last4: string | null
  model: AssistantModel
}

export const assistantKeys = {
  key: ['assistant', 'key'] as const,
  voiceKey: ['assistant', 'voice-key'] as const,
  settings: ['assistant', 'settings'] as const,
}

/** How long the user's own instructions may be; the server keeps the same. */
export const INSTRUCTIONS_MAX = 2000

/** The user's own VoiceLab key, for voice notes to the bot; only its last four are shown. */
export interface VoiceKey {
  set: boolean
  last4: string | null
}

export async function fetchAssistantKey(): Promise<AssistantKey> {
  const { data } = await api.get<AssistantKey>('/assistant/key')
  return data
}

/** Checked with Anthropic first (400 errors.ai_key_invalid, 503 errors.ai_unreachable). */
export async function setAssistantKey(key: string, model: AssistantModel): Promise<AssistantKey> {
  const { data } = await api.put<AssistantKey>('/assistant/key', { key, model })
  return data
}

export async function setAssistantModel(model: AssistantModel): Promise<AssistantKey> {
  const { data } = await api.patch<AssistantKey>('/assistant/key', { model })
  return data
}

export async function removeAssistantKey(): Promise<void> {
  await api.delete('/assistant/key')
}

export async function fetchVoiceKey(): Promise<VoiceKey> {
  const { data } = await api.get<VoiceKey>('/assistant/voice-key')
  return data
}

/** Checked with VoiceLab first (400 errors.voice_key_invalid, 503 errors.voice_unreachable). */
export async function setVoiceKey(key: string): Promise<VoiceKey> {
  const { data } = await api.put<VoiceKey>('/assistant/voice-key', { key })
  return data
}

export async function removeVoiceKey(): Promise<void> {
  await api.delete('/assistant/voice-key')
}

/**
 * The assistant on/off (the keys stay), voice notes on/off (none sent to
 * VoiceLab, none paid for), and the user's own instructions.
 */
export interface AssistantSettings {
  enabled: boolean
  voiceEnabled: boolean
  /** A voice note is also answered by voice (VoiceLab bills each letter). */
  voiceReplies: boolean
  instructions: string
}

export async function fetchAssistantSettings(): Promise<AssistantSettings> {
  const { data } = await api.get<AssistantSettings>('/assistant/settings')
  return data
}

/** What is left out stays; empty instructions remove them. */
export async function updateAssistantSettings(patch: Partial<AssistantSettings>): Promise<AssistantSettings> {
  const { data } = await api.patch<AssistantSettings>('/assistant/settings', patch)
  return data
}
