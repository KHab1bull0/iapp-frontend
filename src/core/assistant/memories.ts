import api from '@/core/api/axios'

/** A fact the assistant keeps about the user, until forgotten. */
export interface Memory {
  id: string
  text: string
  createdAt: string
}

export const MEMORY_MAX = 300
export const memoryKeys = { all: ['assistant', 'memories'] as const }

/** Oldest first. */
export async function fetchMemories(): Promise<Memory[]> {
  const { data } = await api.get<Memory[]>('/assistant/memories')
  return data
}

export async function updateMemory(id: string, text: string): Promise<Memory> {
  const { data } = await api.patch<Memory>(`/assistant/memories/${id}`, { text })
  return data
}

export async function removeMemory(id: string): Promise<void> {
  await api.delete(`/assistant/memories/${id}`)
}
