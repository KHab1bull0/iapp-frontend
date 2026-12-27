import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ToastHost } from '@/core/components/ui/toast'
import { AssistantPage } from './AssistantPage'

const api = vi.hoisted(() => ({
  ASSISTANT_MODELS: ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'],
  assistantKeys: {
    key: ['assistant', 'key'],
    voiceKey: ['assistant', 'voice-key'],
    instructions: ['assistant', 'instructions'],
  },
  fetchVoiceKey: vi.fn(),
  setVoiceKey: vi.fn(),
  removeVoiceKey: vi.fn(),
  INSTRUCTIONS_MAX: 2000,
  fetchInstructions: vi.fn(),
  saveInstructions: vi.fn(),
  fetchAssistantKey: vi.fn(),
  setAssistantKey: vi.fn(),
  setAssistantModel: vi.fn(),
  removeAssistantKey: vi.fn(),
}))
vi.mock('@/core/assistant/api', () => api)

const notifications = vi.hoisted(() => ({
  notificationKeys: { telegram: ['notifications', 'telegram'] },
  fetchTelegram: vi.fn(),
}))
vi.mock('@/core/notifications/api', () => notifications)

const NONE = { set: false, last4: null, model: 'claude-haiku-5-5' }
const SET = { set: true, last4: 'AbCd', model: 'claude-haiku-5-5' }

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

describe('AssistantPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchAssistantKey.mockResolvedValue(NONE)
    api.fetchVoiceKey.mockResolvedValue({ set: false, last4: null })
    api.fetchInstructions.mockResolvedValue('')
    notifications.fetchTelegram.mockResolvedValue({ bot: 'my_bot', linked: true })
  })

  test('with no key: how to get one, and the key is saved with the model chosen', async () => {
    api.setAssistantKey.mockResolvedValue({ ...SET, model: 'claude-opus-5-6' })
    renderPage()
    expect(await screen.findByText(/console\.anthropic\.com/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Anthropic API key'), {
      target: { value: ' sk-ant-api03-xyz ' },
    })
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'claude-opus-5-6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.setAssistantKey).toHaveBeenCalledWith('sk-ant-api03-xyz', 'claude-opus-5-6'))
  })

  test("a key Anthropic refuses says so, and the field keeps what was typed", async () => {
    api.setAssistantKey.mockRejectedValue({
      isAxiosError: true,
      response: { status: 400, data: { message: 'errors.ai_key_invalid' } },
    })
    renderPage()
    const field = await screen.findByLabelText('Anthropic API key')
    fireEvent.change(field, { target: { value: 'sk-ant-bad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findByRole('alert')).textContent).toBe("Anthropic didn't accept this key")
    expect((field as HTMLInputElement).value).toBe('sk-ant-bad')
  })

  test('with a key: only its last four, the model can be changed, the key removed', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.setAssistantModel.mockResolvedValue({ ...SET, model: 'claude-sonnet-5-6' })
    api.removeAssistantKey.mockResolvedValue(undefined)
    renderPage()
    expect(await screen.findByText(/…AbCd/)).toBeTruthy()
    expect(screen.queryByLabelText('Anthropic API key')).toBeNull()

    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'claude-sonnet-5-6' } })
    await waitFor(() => expect(api.setAssistantModel).toHaveBeenCalledWith('claude-sonnet-5-6'))

    fireEvent.click(screen.getByRole('button', { name: 'Remove the key' }))
    await waitFor(() => expect(api.removeAssistantKey).toHaveBeenCalled())
  })

  test('with a key but no Telegram: points to linking the bot', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    notifications.fetchTelegram.mockResolvedValue({ bot: null, linked: false })
    renderPage()
    const link = await screen.findByRole('link', { name: /Link Telegram/ })
    expect(link.getAttribute('href')).toBe('/settings/notifications')
  })

  test('voice notes: the VoiceLab key is saved, then only its last four show and it can be removed', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.setVoiceKey.mockResolvedValue({ set: true, last4: 'WxYz' })
    api.removeVoiceKey.mockResolvedValue(undefined)
    renderPage()
    expect(await screen.findByText(/voicelab\.uz/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('VoiceLab API key'), { target: { value: ' vlk_live_abc ' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' }).at(-1)!)
    await waitFor(() => expect(api.setVoiceKey).toHaveBeenCalledWith('vlk_live_abc'))
    expect(await screen.findByText(/…WxYz/)).toBeTruthy()
    expect(screen.queryByLabelText('VoiceLab API key')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Remove the VoiceLab key' }))
    await waitFor(() => expect(api.removeVoiceKey).toHaveBeenCalled())
  })

  test('a VoiceLab key it refuses says so', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.setVoiceKey.mockRejectedValue({ response: { status: 400, data: { message: 'errors.voice_key_invalid' } } })
    renderPage()
    fireEvent.change(await screen.findByLabelText('VoiceLab API key'), { target: { value: 'vlk_bad' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' }).at(-1)!)
    expect((await screen.findByRole('alert')).textContent).toBe("VoiceLab didn't accept this key")
  })

  test('my instructions: an example adds its line, and Save keeps the text', async () => {
    api.fetchAssistantKey.mockResolvedValue(SET)
    api.fetchInstructions.mockResolvedValue('Menga qisqa yoz')
    api.saveInstructions.mockImplementation(async (text: string) => text)
    renderPage()
    const area = (await screen.findByLabelText('Instructions for the agent')) as HTMLTextAreaElement
    await waitFor(() => expect(area.value).toBe('Menga qisqa yoz'))
    fireEvent.click(screen.getByRole('button', { name: /Taxis and buses/ }))
    expect(area.value).toBe('Menga qisqa yoz\nTaxis and buses always go to Transport')
    expect(screen.getByText(/\/ 2000/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Save instructions' }))
    await waitFor(() =>
      expect(api.saveInstructions).toHaveBeenCalledWith('Menga qisqa yoz\nTaxis and buses always go to Transport'),
    )
    expect(await screen.findByText('Instructions saved')).toBeTruthy()
  })

  test('no key yet: no instructions card', async () => {
    renderPage()
    await screen.findByLabelText('Anthropic API key')
    expect(screen.queryByLabelText('Instructions for the agent')).toBeNull()
  })
})
