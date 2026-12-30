import type { PrayerName } from '@/modules/tasks/api/prayers'

/**
 * The day's prayer times, worked out on the device from the sun's position
 * (no timetable to fetch): Tashkent, dawn and nightfall at 15° below the
 * horizon, Asr by the Hanafi shadow. Close to the published timetable, a few
 * minutes either way: good enough to split the day, not to pray by.
 */
const LAT = 41.2995
const LNG = 69.2401
const ZONE = 5
const DAWN = 15
const NIGHT = 15
const HORIZON = 0.833

export type DayTimes = Record<PrayerName | 'sunrise', string>

const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const wrap = (a: number, b: number) => a - b * Math.floor(a / b)

function julian(y: number, m: number, d: number): number {
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const a = Math.floor(y / 100)
  const b = 2 - a + Math.floor(a / 4)
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5
}

/** The sun's declination and the equation of time on a Julian day. */
function sun(jd: number) {
  const d = jd - 2451545
  const g = wrap(357.529 + 0.98560028 * d, 360)
  const q = wrap(280.459 + 0.98564736 * d, 360)
  const l = wrap(q + 1.915 * Math.sin(rad(g)) + 0.02 * Math.sin(rad(2 * g)), 360)
  const e = 23.439 - 0.00000036 * d
  const ra = wrap(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(l)), Math.cos(rad(l)))) / 15, 24)
  return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(l)))), eqt: q / 15 - ra }
}

const hhmm = (hours: number) => {
  const total = Math.round(wrap(hours + ZONE - LNG / 15, 24) * 60)
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function prayerTimes(day: string): DayTimes {
  const [y, m, d] = day.split('-').map(Number)
  const jd = julian(y, m, d) - LNG / (15 * 24)
  const noon = (t: number) => wrap(12 - sun(jd + t).eqt, 24)
  /** When the sun is `angle` below the horizon, before noon or after. */
  const at = (angle: number, t: number, before: boolean) => {
    const { decl } = sun(jd + t)
    const span =
      deg(
        Math.acos(
          (-Math.sin(rad(angle)) - Math.sin(rad(decl)) * Math.sin(rad(LAT))) /
            (Math.cos(rad(decl)) * Math.cos(rad(LAT))),
        ),
      ) / 15
    return noon(t) + (before ? -span : span)
  }
  const asr = (t: number) => {
    const { decl } = sun(jd + t)
    return at(-deg(Math.atan(1 / (2 + Math.tan(rad(Math.abs(LAT - decl)))))), t, false)
  }
  return {
    fajr: hhmm(at(DAWN, 5 / 24, true)),
    sunrise: hhmm(at(HORIZON, 6 / 24, true)),
    dhuhr: hhmm(noon(12 / 24)),
    asr: hhmm(asr(13 / 24)),
    maghrib: hhmm(at(HORIZON, 18 / 24, false)),
    isha: hhmm(at(NIGHT, 18 / 24, false)),
  }
}
