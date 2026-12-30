import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ToastHost } from '@/core/components/ui/toast'
import { AssistantPage } from './AssistantPage'

const api = vi.hoisted(() => ({
  ASSISTANT_MODELS: ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'],
  INSTRUCTIONS_MAX: 2000,
  assistantKeys: {
    key: ['assistant', 'key'],
    voiceKey: ['assistant', 'voice-key'],
    settings: ['assistant', 'settings'],
  },
  fetchAssistantKey: vi.fn(),
  setAssistantKey: vi.fn(),
  setAssistantModel: vi.fn(),
  removeAssistantKey: vi.fn(),
  fetchVoiceKey: vi.fn(),
  setVoiceKey: vi.fn(),
  removeVoiceKey: vi.fn(),
  fetchAssistantSettings: vi.fn(),
  updateAssistantSettings: vi.fn(),
}))
vi.mock('@/core/assistant/api', () => api)
vi.mock('@/core/assistant/memories', async (orig) => ({
  ...(await orig<object>()),
  fetchMemories: vi.fn().mockResolvedValue([]),
}))

const notifications = vi.hoisted(() => ({
  notificationKeys: { telegram: ['notifications', 'telegram'] },
  fetchTelegram: vi.fn(),
}))
vi.mock('@/core/notifications/api', () => notifications)

const NONE = { set: false, last4: null, model: 'claude-haiku-5-5' }
const SET = { set: true, last4: 'AbCd', model: 'claude-haiku-5-5' }
const ON = { enabled: true, voiceEnabled: true, voiceReplies: false, instructions: '' }

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AssistantPage />
        <ToastHost />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const aiSwitch = () => screen.findByRole('switch', { name: 'AI assistant' })
const voiceSwitch = () => screen.findByRole('switch', { name: 'Voice notes (VoiceLab)' })
const openAi = async () => fireEvent.click(await screen.findByRole('button', { name: 'Configure the AI assistant' }))
const openVoice = async () => fireEvent.click(await screen.findByRole('button', { name: 'Configure voice notes' }))

describe('AssistantPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchAssistantKey.mockResolvedValue(NONE)
    api.fetchVoiceKey.mockResolvedValue({ set: false, last4: null })
    api.fetchAssistantSettings.mockResolvedValue(ON)
    api.updateAssistantSettings.mockImplementation(async (patch: object) => ({ ...ON, ...patch }))
    notifications.fetchTelegram.mockResolvedValue({ bot: 'my_bot', linked: true, enabled: true })
  })

  test('the page itself: on/off and a way into the settings, no key fields', async () => {
    renderPage()
    expect(await screen.findByText('Not set up: no key yet')).toBeTruthy()
    expect((await aiSwitch()).hasAttribute('disabled')).toBe(true)
    expect(screen.queryByLabelText('Anthropic API key')).toBeNull()
  })

  test('with no key: the settings show how to get one, and save it with the model chosen', async () => {
    api.setAssistantKey.mockResolvedValue({ ...SET, model: 'claude-opus-5-6' })
    renderPage()
    await openAi()
    expect(await screen.findByText(/console\.anthropic\.com/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Anthropic API key'), { target: { value: ' sk-ant-api03-xyz ' } })
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'claude-opus-5-6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.setAssistantKey).toHaveBeenCalledWith('sk-ant-api03-xyz', 'claude-opus-5-6'))
  })

  test('a key Anthropic refuses says so, and the field keeps what was typed', async () => {
    api.setAssistantKey.mockRejectedValue({ response: { status: 400, data: { message: 'errors.ai_key_invalid' } } })
    renderPage()
    await openAi()
    const field = await screen.findByLabelText('Anthropic API key')
    fireEvent.change(field, { target: { value: 'sk-ant-bad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findByRole('alert')).textContent).toBe("Anthropic didn't accept this key")
    expect((field as HTMLInputElement).value).toBe('sk-ant-bad')
  })

  test('with a key: switched off and on from the page itself, the key kept', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    renderPage()
    expect(await screen.findByText('Key …AbCd · Haiku 5.5 — fast and cheap')).toBeTruthy()
    const toggle = await aiSwitch()
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(toggle)
    await waitFor(() => expect(api.updateAssistantSettings).toHaveBeenCalledWith({ enabled: false }))
    expect(await screen.findByText(/Off: the bot doesn't answer/)).toBeTruthy()
    expect(api.removeAssistantKey).not.toHaveBeenCalled()
  })

  test('in the settings: the model changes, the key can be removed', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.setAssistantModel.mockResolvedValue({ ...SET, model: 'claude-sonnet-5-6' })
    api.removeAssistantKey.mockResolvedValue(undefined)
    renderPage()
    await openAi()
    fireEvent.change(await screen.findByLabelText('Model'), { target: { value: 'claude-sonnet-5-6' } })
    await waitFor(() => expect(api.setAssistantModel).toHaveBeenCalledWith('claude-sonnet-5-6'))
    fireEvent.click(screen.getByRole('button', { name: 'Remove the key' }))
    await waitFor(() => expect(api.removeAssistantKey).toHaveBeenCalled())
  })

  test('in the settings: an example adds its line to my instructions, and Save keeps them', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.fetchAssistantSettings.mockResolvedValue({ ...ON, instructions: 'Menga qisqa yoz' })
    renderPage()
    await openAi()
    const area = (await screen.findByLabelText('Instructions for the agent')) as HTMLTextAreaElement
    expect(area.value).toBe('Menga qisqa yoz')
    fireEvent.click(screen.getByRole('button', { name: /Taxis and buses/ }))
    expect(area.value).toBe('Menga qisqa yoz\nTaxis and buses always go to Transport')
    expect(screen.getByText(/\/ 2000/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Save instructions' }))
    await waitFor(() =>
      expect(api.updateAssistantSettings).toHaveBeenCalledWith({
        instructions: 'Menga qisqa yoz\nTaxis and buses always go to Transport',
      }),
    )
    expect(await screen.findByText('Instructions saved')).toBeTruthy()
  })

  test('with a key but no Telegram: the page points to linking the bot', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    notifications.fetchTelegram.mockResolvedValue({ bot: null, linked: false, enabled: true })
    renderPage()
    const link = await screen.findByRole('link', { name: /Link Telegram/ })
    expect(link.getAttribute('href')).toBe('/settings/notifications')
  })

  test('voice: no AI key, so nothing to switch on yet', async () => {
    renderPage()
    expect((await voiceSwitch()).hasAttribute('disabled')).toBe(true)
    expect(screen.getByText('Set up the AI assistant first')).toBeTruthy()
  })

  test('voice: the key is saved in its settings; then it switches off on the page, the key kept', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.setVoiceKey.mockResolvedValue({ set: true, last4: 'WxYz' })
    renderPage()
    expect((await voiceSwitch()).hasAttribute('disabled')).toBe(true)
    await openVoice()
    expect(await screen.findByText(/voicelab\.uz/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('VoiceLab API key'), { target: { value: ' vlk_live_abc ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.setVoiceKey).toHaveBeenCalledWith('vlk_live_abc'))
    expect((await screen.findAllByText('Key …WxYz')).length).toBeGreaterThan(0)
    // Back on the page: the sheet closed.
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByLabelText('VoiceLab API key')).toBeNull())

    const toggle = await voiceSwitch()
    await waitFor(() => expect(toggle.hasAttribute('disabled')).toBe(false))
    fireEvent.click(toggle)
    await waitFor(() => expect(api.updateAssistantSettings).toHaveBeenCalledWith({ voiceEnabled: false }))
    expect(await screen.findByText(/no VoiceLab credits are spent/)).toBeTruthy()
    expect(api.removeVoiceKey).not.toHaveBeenCalled()
  })

  test('voice: a key VoiceLab refuses says so; a kept one can be removed', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.setVoiceKey.mockRejectedValue({ response: { status: 400, data: { message: 'errors.voice_key_invalid' } } })
    renderPage()
    await openVoice()
    fireEvent.change(await screen.findByLabelText('VoiceLab API key'), { target: { value: 'vlk_bad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findByRole('alert')).textContent).toBe("VoiceLab didn't accept this key")
  })

  test('voice: a kept key can be removed in its settings', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.fetchVoiceKey.mockResolvedValue({ set: true, last4: 'WxYz' })
    api.removeVoiceKey.mockResolvedValue(undefined)
    renderPage()
    await openVoice()
    fireEvent.click(await screen.findByRole('button', { name: 'Remove the VoiceLab key' }))
    await waitFor(() => expect(api.removeVoiceKey).toHaveBeenCalled())
  })

  test('spoken replies: off by default, switched on under voice notes once voice works', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.fetchVoiceKey.mockResolvedValue({ set: true, last4: 'WxYz' })
    renderPage()
    const toggle = await screen.findByRole('switch', { name: 'Spoken replies' })
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText(/bills each letter/)).toBeTruthy()
    fireEvent.click(toggle)
    await waitFor(() => expect(api.updateAssistantSettings).toHaveBeenCalledWith({ voiceReplies: true }))
  })

  test('spoken replies can not be switched on while voice notes are off', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.fetchVoiceKey.mockResolvedValue({ set: true, last4: 'WxYz' })
    api.fetchAssistantSettings.mockResolvedValue({ ...ON, voiceEnabled: false })
    renderPage()
    expect((await screen.findByRole('switch', { name: 'Spoken replies' })).hasAttribute('disabled')).toBe(true)
  })
})
