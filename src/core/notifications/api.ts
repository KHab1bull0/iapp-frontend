import api from '@/core/api/axios'

/** What the server stores per device: the browser's PushSubscription, flattened. */
export interface PushSubscriptionDto {
  endpoint: string
  keys: { p256dh: string; auth: string }
  expirationTime: number | null
  userAgent: string
}

export interface PushDevice {
  id: string
  userAgent: string
  createdAt: string
  lastSuccessAt: string | null
}

export interface NotificationSettings {
  /** "HH:MM", the user's local time: every periodic reminder comes from here… */
  activeFrom: string
  /** …until here, both included. Never before activeFrom (the server answers 400 errors.bad_hours). */
  activeUntil: string
  /** Hourly pushes of today's tasks that have no time, within the active hours. */
  tasksDigest: boolean
  /**
   * Timed tasks: each one is pushed its own remindBefore minutes ahead of its
   * dueTime, so there is no time here. The name is from when only habits did this.
   */
  habitReminders: boolean
  /** Every 3 hours within the active hours, only while words wait for review. */
  /** Every 3 hours within the active hours: a nudge to log spending. */
  financeReminder: boolean
}

export const notificationKeys = {
  publicKey: ['notifications', 'public-key'] as const,
  settings: ['notifications', 'settings'] as const,
  devices: ['notifications', 'devices'] as const,
  telegram: ['notifications', 'telegram'] as const,
  telegramLink: ['notifications', 'telegram', 'link'] as const,
}

/**
 * bot: the user's own bot's @username (null: none yet); linked: their chat is
 * connected; enabled: notifications go there (off keeps the bot and the chat).
 */
export interface TelegramStatus {
  bot: string | null
  linked: boolean
  enabled: boolean
}

export async function fetchTelegram(): Promise<TelegramStatus> {
  const { data } = await api.get<TelegramStatus>('/notifications/telegram')
  return data
}

/** A one-time link to the bot (15 minutes); Start in it links the chat. */
export async function createTelegramLink(): Promise<{ url: string }> {
  const { data } = await api.post<{ url: string }>('/notifications/telegram/link')
  return data
}

/** The user's bot, from its @BotFather token; the server checks it with Telegram (400 errors.telegram_token_invalid). */
export async function setTelegramBot(token: string): Promise<TelegramStatus> {
  const { data } = await api.put<TelegramStatus>('/notifications/telegram', { token })
  return data
}

/** Notifications to Telegram on or off; the bot and the chat stay. */
export async function setTelegramEnabled(enabled: boolean): Promise<TelegramStatus> {
  const { data } = await api.patch<TelegramStatus>('/notifications/telegram', { enabled })
  return data
}

/** Forgets the bot and the chat: no more messages there. */
export async function removeTelegramBot(): Promise<void> {
  await api.delete('/notifications/telegram')
}

/** null: the server has no VAPID keys, so push is not available at all yet. */
export async function fetchPublicKey(): Promise<string | null> {
  const { data } = await api.get<{ publicKey: string | null }>('/notifications/public-key')
  return data.publicKey
}

/** An upsert by endpoint: sending the same subscription again is harmless. */
export async function saveSubscription(dto: PushSubscriptionDto): Promise<void> {
  await api.post('/notifications/subscriptions', dto)
}

/**
 * The token is passed in only on sign-out, where the request has to go out
 * with the session that is being ended (the interceptor reads localStorage,
 * which is already cleared by then).
 */
export async function deleteSubscription(endpoint: string, token?: string): Promise<void> {
  await api.delete('/notifications/subscriptions', {
    data: { endpoint },
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
}

export async function fetchDevices(): Promise<PushDevice[]> {
  const { data } = await api.get<PushDevice[]>('/notifications/subscriptions')
  return data
}

export async function fetchSettings(): Promise<NotificationSettings> {
  const { data } = await api.get<NotificationSettings>('/notifications/settings')
  return data
}

export async function updateSettings(patch: Partial<NotificationSettings>): Promise<NotificationSettings> {
  const { data } = await api.patch<NotificationSettings>('/notifications/settings', patch)
  return data
}

/** How many of the user's devices the test reached. */
export async function sendTest(): Promise<number> {
  const { data } = await api.post<{ sent: number }>('/notifications/test')
  return data.sent
}
