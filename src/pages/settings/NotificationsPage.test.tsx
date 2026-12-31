import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ToastHost } from '@/core/components/ui/toast'
import { installFakePush, uninstallFakePush, UA } from '@/test/push'
import { NotificationsPage } from './NotificationsPage'

const api = vi.hoisted(() => ({
  notificationKeys: {
    publicKey: ['notifications', 'public-key'],
    settings: ['notifications', 'settings'],
    devices: ['notifications', 'devices'],
    telegram: ['notifications', 'telegram'],
    telegramLink: ['notifications', 'telegram', 'link'],
  },
  fetchPublicKey: vi.fn(),
  saveSubscription: vi.fn(),
  deleteSubscription: vi.fn(),
  fetchDevices: vi.fn(),
  fetchSettings: vi.fn(),
  updateSettings: vi.fn(),
  sendTest: vi.fn(),
  fetchTelegram: vi.fn(),
  createTelegramLink: vi.fn(),
  setTelegramBot: vi.fn(),
  removeTelegramBot: vi.fn(),
  setTelegramEnabled: vi.fn(),
}))
vi.mock('@/core/notifications/api', () => api)

const KEY = 'BDxrGylovc0doQJluj-uAqzxpEHkJfyjVfondqgBadfog-sk7pdjyiIM6SHz6wFBAmN-6The2oDbxDIQbulnM8g'
const SETTINGS = {
  activeFrom: '08:00',
  activeUntil: '21:00',
  tasksDigest: true,
  habitReminders: true,
  financeReminder: true,
}

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <NotificationsPage />
        <ToastHost />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('NotificationsPage', () => {
  beforeEach(() => {
    api.fetchPublicKey.mockResolvedValue(KEY)
    api.saveSubscription.mockResolvedValue(undefined)
    api.deleteSubscription.mockResolvedValue(undefined)
    api.fetchDevices.mockResolvedValue([])
    api.fetchSettings.mockResolvedValue(SETTINGS)
    api.updateSettings.mockImplementation(async (patch: object) => ({ ...SETTINGS, ...patch }))
    api.sendTest.mockResolvedValue(2)
    // No bot of the user's yet, unless a test says so.
    api.fetchTelegram.mockResolvedValue({ bot: null, linked: false, enabled: true })
    api.createTelegramLink.mockResolvedValue({ url: 'https://t.me/my_iapp_bot?start=abc123' })
    api.setTelegramBot.mockResolvedValue({ bot: 'my_iapp_bot', linked: false, enabled: true })
    api.removeTelegramBot.mockResolvedValue(undefined)
  })
  afterEach(() => {
    uninstallFakePush()
    vi.clearAllMocks()
  })

  test('the server without push keys: a calm "not yet", no button', async () => {
    installFakePush()
    api.fetchPublicKey.mockResolvedValue(null)
    renderPage()
    expect(await screen.findByText('Notifications are not available yet')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Turn on notifications' })).toBeNull()
  })

  test('iPhone Safari in a tab: the Add to Home Screen steps', () => {
    installFakePush({ ua: UA.iphone, supported: false })
    renderPage()
    expect(screen.getByText('Add Marqum to your Home Screen first')).toBeTruthy()
    expect(screen.getByText('Choose “Add to Home Screen”')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Turn on notifications' })).toBeNull()
  })

  test('while this device is checked: a busy card shaped like the status card', async () => {
    installFakePush()
    const { container } = renderPage()
    expect(container.querySelector('[aria-busy="true"]')?.textContent).toContain('Loading…')
    await screen.findByRole('button', { name: 'Turn on notifications' })
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })

  test('blocked: explains where to allow it', async () => {
    installFakePush({ permission: 'denied' })
    renderPage()
    expect(await screen.findByText('Notifications are blocked')).toBeTruthy()
    expect(screen.getByText('iPhone: Settings → Notifications → Marqum')).toBeTruthy()
  })

  test('off → enable subscribes and registers the device', async () => {
    const push = installFakePush()
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Turn on notifications' }))

    await waitFor(() => expect(api.saveSubscription).toHaveBeenCalled())
    expect(push.requestPermission).toHaveBeenCalled()
    expect(push.pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }))
    expect(api.saveSubscription.mock.calls[0][0]).toMatchObject({
      endpoint: 'https://push.example/device-1',
      keys: { p256dh: 'p256dh-key', auth: 'auth-key' },
    })
    expect(await screen.findByText('Notifications are on')).toBeTruthy()
  })

  test('on: reminders save on toggle, and the test button reports the devices reached', async () => {
    installFakePush({ subscribed: true })
    api.fetchDevices.mockResolvedValue([
      { id: 'd1', userAgent: UA.iphone, createdAt: '2026-11-01T08:00:00Z', lastSuccessAt: null },
    ])
    renderPage()

    const digest = await screen.findByRole('switch', { name: 'Tasks: Hourly reminder' })
    expect(digest.getAttribute('aria-checked')).toBe('true')

    const finance = screen.getByRole('switch', { name: 'Finance: Every 3 hours' })
    const was = finance.getAttribute('aria-checked') === 'true'
    fireEvent.click(finance)
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ financeReminder: !was }))

    fireEvent.click(screen.getByRole('button', { name: 'Send a test notification' }))
    await waitFor(() => expect(api.sendTest).toHaveBeenCalled())
    expect(await screen.findByText('Sent to 2 devices')).toBeTruthy()

    expect(await screen.findByText('iPhone · Safari')).toBeTruthy()
    expect(screen.getByText('Nothing delivered yet')).toBeTruthy()
  })

  test('on: the reminders show a busy skeleton while they load, and the test button waits for its request', async () => {
    installFakePush({ subscribed: true })
    api.fetchSettings.mockReturnValue(new Promise(() => {}))
    api.sendTest.mockReturnValue(new Promise(() => {}))
    const { container } = renderPage()

    const test = await screen.findByRole('button', { name: 'Send a test notification' })
    const busy = container.querySelector('[aria-busy="true"]')
    expect(busy?.textContent).toContain('Loading…')
    expect(screen.queryByRole('switch')).toBeNull()

    fireEvent.click(test)
    const sending = (await screen.findByRole('button', { name: 'Sending…' })) as HTMLButtonElement
    expect(sending.disabled).toBe(true)
  })

  test('on: a test that reached nobody says what to try', async () => {
    installFakePush({ subscribed: true })
    api.sendTest.mockResolvedValue(0)
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Send a test notification' }))
    expect(await screen.findByText(/didn't reach any device/)).toBeTruthy()
  })

  test('on: the groups are General, Tasks, Finance, in that order (no English)', async () => {
    installFakePush({ subscribed: true })
    renderPage()

    await screen.findByRole('switch', { name: 'Tasks: Hourly reminder' })
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    // The status card's heading, Telegram's, then the reminder groups, then the devices (none here).
    expect(headings[1]).toBe('Telegram')
    expect(headings.slice(2)).toEqual(['General', 'Tasks', 'Finance'])
    expect(screen.getAllByRole('switch').map((s) => s.getAttribute('aria-label'))).toEqual([
      'Tasks: Hourly reminder',
      'Tasks: Timed tasks',
      'Finance: Every 3 hours',
    ])
    // The only times on the page are the shared active hours.
    expect(screen.getAllByLabelText(/^Active hours: /)).toHaveLength(2)
    expect(document.querySelectorAll('input[type="time"]')).toHaveLength(2)
  })

  test('on: the timed tasks switch saves', async () => {
    installFakePush({ subscribed: true })
    renderPage()
    const timed = await screen.findByRole('switch', { name: 'Tasks: Timed tasks' })
    expect(timed.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(timed)
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ habitReminders: false }))
  })

  test('on: the finance switch saves', async () => {
    installFakePush({ subscribed: true })
    renderPage()
    const finance = await screen.findByRole('switch', { name: 'Finance: Every 3 hours' })
    expect(finance.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(finance)
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ financeReminder: false }))
    expect(screen.getByRole('switch', { name: 'Finance: Every 3 hours' }).getAttribute('aria-checked')).toBe('false')
  })

  test('on: an active-hours time is saved once, after typing stops', async () => {
    installFakePush({ subscribed: true })
    renderPage()
    const time = (await screen.findByLabelText('Active hours: From')) as HTMLInputElement
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.change(time, { target: { value: '09:3' } })
      fireEvent.change(time, { target: { value: '09:30' } })
      await act(() => vi.advanceTimersByTimeAsync(799))
      expect(api.updateSettings).not.toHaveBeenCalled()
      await act(() => vi.advanceTimersByTimeAsync(1))
      expect(api.updateSettings).toHaveBeenCalledTimes(1)
      expect(api.updateSettings).toHaveBeenCalledWith({ activeFrom: '09:30' })
    } finally {
      vi.useRealTimers()
    }
  })

  test('on: the active hours run from one time until another, and the until is saved', async () => {
    installFakePush({ subscribed: true })
    renderPage()
    const from = (await screen.findByLabelText('Active hours: From')) as HTMLInputElement
    const until = screen.getByLabelText('Active hours: Until') as HTMLInputElement
    expect(from.value).toBe('08:00')
    expect(until.value).toBe('21:00')

    fireEvent.change(until, { target: { value: '22:00' } })
    fireEvent.blur(until)
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ activeUntil: '22:00' }))
  })

  test('on: an until before the from is not sent, and says why', async () => {
    installFakePush({ subscribed: true })
    renderPage()
    const until = (await screen.findByLabelText('Active hours: Until')) as HTMLInputElement
    fireEvent.change(until, { target: { value: '07:00' } })
    fireEvent.blur(until)
    expect(await screen.findByText("The last hour can't be before the first")).toBeTruthy()
    expect(api.updateSettings).not.toHaveBeenCalled()
    expect(until.value).toBe('21:00')
  })

  test('on: the active hours stay while every reminder is off', async () => {
    installFakePush({ subscribed: true })
    api.fetchSettings.mockResolvedValue({
      ...SETTINGS,
      tasksDigest: false,
      habitReminders: false,
          financeReminder: false,
    })
    renderPage()
    await screen.findByRole('switch', { name: 'Tasks: Hourly reminder' })
    expect(screen.getByLabelText('Active hours: From')).toBeTruthy()
    expect(screen.getByLabelText('Active hours: Until')).toBeTruthy()
  })

  test('a failed save puts the switch back', async () => {
    installFakePush({ subscribed: true })
    api.updateSettings.mockRejectedValue(new Error('offline'))
    renderPage()
    const digest = await screen.findByRole('switch', { name: 'Tasks: Hourly reminder' })
    fireEvent.click(digest)
    expect(await screen.findByText("Couldn't save the setting")).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Tasks: Hourly reminder' }).getAttribute('aria-checked')).toBe('true')
  })

  describe('Telegram', () => {
    test('no bot yet: how to make one, and a field for its token that is checked on save', async () => {
      installFakePush({ subscribed: true })
      renderPage()
      const field = await screen.findByLabelText('Bot token')
      expect(field.getAttribute('type')).toBe('password')
      expect(screen.getByText(/@BotFather/)).toBeTruthy()
      expect(screen.queryByRole('link', { name: 'Connect Telegram' })).toBeNull()

      fireEvent.change(field, { target: { value: '  123456:AAbbCCddEEffGGhhIIjjKK  ' } })
      api.fetchTelegram.mockResolvedValue({ bot: 'my_iapp_bot', linked: false, enabled: true })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(api.setTelegramBot).toHaveBeenCalledWith('123456:AAbbCCddEEffGGhhIIjjKK'))
      expect(await screen.findByRole('link', { name: 'Connect Telegram' })).toBeTruthy()
      expect(screen.getByText(/@my_iapp_bot/)).toBeTruthy()
    })

    test('a token Telegram refuses: says so, and stays to be fixed', async () => {
      installFakePush({ subscribed: true })
      api.setTelegramBot.mockRejectedValue({
        isAxiosError: true,
        response: { status: 400, data: { message: 'errors.telegram_token_invalid' } },
      })
      renderPage()
      fireEvent.change(await screen.findByLabelText('Bot token'), { target: { value: '1:wrong' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText("Telegram doesn't know this token")).toBeTruthy()
      expect(screen.getByLabelText('Bot token')).toBeTruthy()
    })

    test('a bot, not linked: a link that opens it to connect; the bot can be removed', async () => {
      installFakePush({ subscribed: true })
      api.fetchTelegram.mockResolvedValue({ bot: 'my_iapp_bot', linked: false, enabled: true })
      renderPage()
      const link = await screen.findByRole('link', { name: 'Connect Telegram' })
      expect(link.getAttribute('href')).toBe('https://t.me/my_iapp_bot?start=abc123')
      expect(link.getAttribute('target')).toBe('_blank')

      api.fetchTelegram.mockResolvedValue({ bot: null, linked: false, enabled: true })
      fireEvent.click(screen.getByRole('button', { name: 'Remove bot' }))
      await waitFor(() => expect(api.removeTelegramBot).toHaveBeenCalled())
      expect(await screen.findByLabelText('Bot token')).toBeTruthy()
    })

    test('linked: says so; a test goes there', async () => {
      installFakePush({ subscribed: true })
      api.fetchTelegram.mockResolvedValue({ bot: 'my_iapp_bot', linked: true, enabled: true })
      renderPage()
      expect(await screen.findByText('Telegram is connected')).toBeTruthy()
      expect(screen.queryByRole('link', { name: 'Connect Telegram' })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Test in Telegram' }))
      await waitFor(() => expect(api.sendTest).toHaveBeenCalled())
      expect(await screen.findByText('Sent — check Telegram')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Remove bot' })).toBeTruthy()
    })

    test('linked: sending to Telegram switches off and on, the bot kept', async () => {
      installFakePush({ subscribed: true })
      api.fetchTelegram.mockResolvedValue({ bot: 'my_iapp_bot', linked: true, enabled: true })
      api.setTelegramEnabled.mockResolvedValue({ bot: 'my_iapp_bot', linked: true, enabled: false })
      renderPage()
      const toggle = await screen.findByRole('switch', { name: 'Send to Telegram' })
      expect(toggle.getAttribute('aria-checked')).toBe('true')
      fireEvent.click(toggle)
      await waitFor(() => expect(api.setTelegramEnabled).toHaveBeenCalledWith(false))
      expect(api.removeTelegramBot).not.toHaveBeenCalled()
      expect(await screen.findByText('Telegram is paused')).toBeTruthy()
    })

    test('on a desktop browser without push too: Telegram can be set up and tried', async () => {
      installFakePush({ supported: false })
      api.fetchTelegram.mockResolvedValue({ bot: 'my_iapp_bot', linked: true, enabled: true })
      renderPage()
      expect(await screen.findByText('Telegram is connected')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Test in Telegram' })).toBeTruthy()
    })

    test('push off on this device but Telegram linked: the reminders can still be set', async () => {
      installFakePush()
      api.fetchTelegram.mockResolvedValue({ bot: 'my_iapp_bot', linked: true, enabled: true })
      renderPage()
      await screen.findByRole('button', { name: 'Turn on notifications' })
      expect(await screen.findByRole('switch', { name: 'Tasks: Hourly reminder' })).toBeTruthy()
    })
  })
})
