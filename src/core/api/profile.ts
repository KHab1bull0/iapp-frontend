import api from './axios'

export interface Profile {
  id: string
  username: string
  /** Verified, lower-cased; a second way to sign in. */
  email?: string | null
  displayName: string | null
  createdAt: string
}

export async function fetchProfile(): Promise<Profile> {
  const { data } = await api.get<Profile>('/profile')
  return data
}

/** A blank name clears it; the server trims. */
export async function updateProfile(dto: { displayName: string }): Promise<Profile> {
  const { data } = await api.patch<Profile>('/profile', dto)
  return data
}

/** A 6-digit code to `email`, to put it on the account (or change it). */
export async function sendEmailCode(email: string): Promise<void> {
  await api.post('/profile/email', { email })
}

/** The right code puts the email on the account. */
export async function verifyEmailCode(code: string): Promise<{ email: string }> {
  const { data } = await api.post<{ email: string }>('/profile/email/verify', { code })
  return data
}
