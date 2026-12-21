import { defineMessages, useMessages } from '@/core/i18n'

export const wellbeingMessages = defineMessages(
  {
    title: 'Holat',
    sub: 'Uyqu va kunlik kayfiyat',
    loading: 'Yuklanmoqda…',
    failed: "Yuklab bo'lmadi",
    retry: 'Qayta urinish',
    nothing: "Hali yo'q",
    days: 'Kunlar',
    sleepLabel: (range: string, wakings: number, awake: string) =>
      wakings > 0 ? `Uyqu ${range}, ${wakings} marta uyg'ondi, ${awake} uyg'oq` : `Uyqu ${range}`,
    addSleep: "Uyqu qo'shish",
    mood: 'Kayfiyat',
    moodOf: (n: number) => `${n}/10`,
    sleep: {
      title: 'Uyqu',
      edit: 'Uyquni tahrirlash',
      bed: 'Yotdim',
      up: 'Turdim',
      wakings: "Uyg'ondim (marta)",
      awake: "Uyg'oq (daqiqa)",
      save: 'Saqlash',
      remove: "O'chirish",
      saved: 'Uyqu saqlandi',
      failed: "Saqlab bo'lmadi",
    },
    moodForm: {
      title: 'Kun qanday o‘tdi?',
      score: (n: number) => `${n} ball`,
      note: 'Izoh (ixtiyoriy)',
      save: 'Saqlash',
      remove: "O'chirish",
      failed: "Saqlab bo'lmadi",
    },
    card: {
      open: 'Holatni ochish',
      askSleep: 'Qanday uxladingiz?',
      askMood: 'Kun qanday o‘tdi?',
      addSleep: 'Uyquni kiritish',
      addMood: 'Kayfiyatni belgilash',
    },
  },
  {
    title: 'Wellbeing',
    sub: 'Sleep and the mood of each day',
    loading: 'Loading…',
    failed: "Couldn't load",
    retry: 'Try again',
    nothing: 'Nothing yet',
    days: 'Days',
    sleepLabel: (range: string, wakings: number, awake: string) =>
      wakings > 0 ? `Sleep ${range}, woke ${wakings} time${wakings === 1 ? '' : 's'}, ${awake} awake` : `Sleep ${range}`,
    addSleep: 'Add sleep',
    mood: 'Mood',
    moodOf: (n: number) => `${n}/10`,
    sleep: {
      title: 'Sleep',
      edit: 'Edit sleep',
      bed: 'In bed',
      up: 'Up',
      wakings: 'Woke (times)',
      awake: 'Awake (minutes)',
      save: 'Save',
      remove: 'Delete',
      saved: 'Sleep saved',
      failed: "Couldn't save",
    },
    moodForm: {
      title: 'How was the day?',
      score: (n: number) => `${n} points`,
      note: 'Note (optional)',
      save: 'Save',
      remove: 'Delete',
      failed: "Couldn't save",
    },
    card: {
      open: 'Open Wellbeing',
      askSleep: 'How did you sleep?',
      askMood: 'How was the day?',
      addSleep: 'Add your sleep',
      addMood: 'Rate the day',
    },
  },
)

export type WellbeingMessages = (typeof wellbeingMessages)['uz']

export function useWellbeingT(): WellbeingMessages {
  return useMessages(wellbeingMessages)
}
