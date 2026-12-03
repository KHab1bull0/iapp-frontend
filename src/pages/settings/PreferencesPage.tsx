import { useState } from 'react'
import type React from 'react'
import clsx from 'clsx'
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useTheme, type ThemePreference } from '@/core/contexts/ThemeContext'
import { useLang, type Lang } from '@/core/i18n'
import { useCoreT } from '@/core/i18n/useCoreT'
import { MAX_SCALE, MIN_SCALE, STEP, setTextScale, storedTextScale } from '@/core/lib/textSize'
import { SettingsSubpage } from './SettingsSubpage'
import s from './settings.module.scss'

const THEME_ICONS: Record<ThemePreference, LucideIcon> = { light: Sun, dark: Moon, system: Monitor }

/** Each language named in itself, so it can be found whichever one is on screen. */
const LANGUAGE_NAMES: Record<Lang, string> = { uz: "O'zbekcha", en: 'English' }

export function PreferencesPage() {
  const { preference, setPreference } = useTheme()
  const { lang, setLang } = useLang()
  const t = useCoreT()
  const themes: ThemePreference[] = ['light', 'dark', 'system']
  // The slider in whole percent (85–140), the scale itself a fraction.
  const [scale, setScale] = useState(storedTextScale)
  const pickScale = (n: number) => setScale(setTextScale(n))
  const pct = (n: number) => Math.round(n * 100)

  return (
    <SettingsSubpage title={t.settings.preferences} description={t.settings.preferencesSub}>
      <div className={clsx(s.card, s.settingsCard)}>
        <div className={s.cardHead}>
          <h2 className={s.h3}>{t.preferences.appearance}</h2>
        </div>
        <div className={s.settingsRow}>
          <div>
            <div className={s.rowTitle}>{t.preferences.theme}</div>
            <div className={s.rowSub}>{t.preferences.themeHint}</div>
          </div>
          <div className={s.themeSegment} role="radiogroup" aria-label={t.preferences.theme}>
            {themes.map((value) => {
              const Icon = THEME_ICONS[value]
              return (
                <button
                  key={value}
                  role="radio"
                  aria-checked={preference === value}
                  className={clsx(s.segment, preference === value && s.active)}
                  onClick={() => setPreference(value)}
                >
                  <Icon size={14} /> {t.preferences[value]}
                </button>
              )
            })}
          </div>
        </div>
        <div className={s.settingsRow}>
          <div>
            <div className={s.rowTitle}>{t.preferences.textSize}</div>
            <div className={s.rowSub}>{t.preferences.textSizeHint}</div>
          </div>
          <div className={s.textSize}>
            <div className={s.textSizeRow}>
              <span className={s.textSizeSmall} aria-hidden>A</span>
              <input
                type="range"
                className={s.slider}
                aria-label={t.preferences.textSize}
                min={pct(MIN_SCALE)}
                max={pct(MAX_SCALE)}
                step={pct(STEP)}
                value={pct(scale)}
                onChange={(e) => pickScale(Number(e.target.value) / 100)}
                style={{ '--fill': `${((scale - MIN_SCALE) / (MAX_SCALE - MIN_SCALE)) * 100}%` } as React.CSSProperties}
              />
              <span className={s.textSizeBig} aria-hidden>A</span>
            </div>
            <div className={s.textSizeFoot}>
              <span className={s.textSizeValue}>{pct(scale)}%</span>
              {scale !== 1 && (
                <button type="button" className={s.textSizeReset} onClick={() => pickScale(1)}>
                  {t.preferences.reset}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className={clsx(s.card, s.settingsCard)}>
        <div className={s.cardHead}>
          <h2 className={s.h3}>{t.preferences.language}</h2>
        </div>
        <div className={s.settingsRow}>
          <div>
            <div className={s.rowTitle}>{t.preferences.appLanguage}</div>
            <div className={s.rowSub}>{t.preferences.languageHint}</div>
          </div>
          <div className={s.themeSegment} role="radiogroup" aria-label={t.preferences.appLanguage}>
            {(Object.keys(LANGUAGE_NAMES) as Lang[]).map((value) => (
              <button
                key={value}
                role="radio"
                lang={value}
                aria-checked={lang === value}
                className={clsx(s.segment, lang === value && s.active)}
                onClick={() => setLang(value)}
              >
                {LANGUAGE_NAMES[value]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </SettingsSubpage>
  )
}
