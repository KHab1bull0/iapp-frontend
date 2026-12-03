import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/core/contexts/AuthContext'
import { AuthPage } from './AuthPage'

const http = vi.hoisted(() => ({
  post: vi.fn(),
  interceptors: { response: { use: vi.fn(), eject: vi.fn() } },
}))
vi.mock('@/core/api/axios', () => ({ default: http }))

describe('AuthPage', () => {
  test('Sign in is disabled and says so while the request runs', async () => {
    http.post.mockReturnValue(new Promise(() => {}))
    render(
      <AuthProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AuthProvider>,
    )
    fireEvent.change(screen.getByLabelText('Username or email'), { target: { value: 'bobby' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } })
    fireEvent.submit(screen.getByLabelText('Username or email').closest('form')!)

    const wait = (await screen.findByRole('button', { name: 'Please wait…' })) as HTMLButtonElement
    expect(wait.disabled).toBe(true)
    expect(http.post).toHaveBeenCalledWith('/auth/login', { username: 'bobby', password: 'secret' })
  })

  test('signing in takes a login or an email', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AuthProvider>,
    )
    expect(screen.getByRole('textbox', { name: 'Username or email' })).toBeTruthy()
  })

  test('signing up: name, login, email, password; then the code from the email makes the account', async () => {
    http.post.mockReset()
    http.post.mockImplementation((url: string) =>
      url === '/auth/register/start'
        ? Promise.resolve({ data: undefined })
        : new Promise(() => {}),
    )
    render(
      <AuthProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AuthProvider>,
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Register' })[0])
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Habib' } })
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'habib' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'me@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } })
    fireEvent.submit(screen.getByLabelText('Name').closest('form')!)

    expect(await screen.findByText(/sent to me@example.com/)).toBeTruthy()
    expect(http.post).toHaveBeenCalledWith('/auth/register/start', {
      displayName: 'Habib',
      username: 'habib',
      email: 'me@example.com',
      password: 'secret',
    })
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: '123 456' } })
    fireEvent.submit(screen.getByLabelText('Code').closest('form')!)
    expect(http.post).toHaveBeenLastCalledWith('/auth/register/verify', { email: 'me@example.com', code: '123456' })
    // Back to the form, to fix the email.
    expect(screen.getByRole('button', { name: /Change email/ })).toBeTruthy()
  })
})
