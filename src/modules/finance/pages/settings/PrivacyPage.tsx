import { EyeOff } from 'lucide-react'
import { ListGroup, ListRow } from '@/core/components/ui/List'
import { Switch } from '@/core/components/ui/Switch'
import { useFinanceT } from '@/modules/finance/i18n'
import { useMoneyHiddenDefault } from '@/modules/finance/lib/hiddenMoney'
import { FinanceSettingsSubpage } from './FinanceSettingsSubpage'

/**
 * Finance settings → hiding amounts: whether the balance and the income and
 * expense totals start hidden. Kept on this device; each page's eye still
 * shows or hides its own, and changing this applies to every page again.
 */
export function PrivacyPage() {
  const t = useFinanceT()
  const [hidden, setHidden] = useMoneyHiddenDefault()
  return (
    <FinanceSettingsSubpage title={t.settings.privacy} description={t.settings.privacyDesc}>
      <ListGroup footer={t.money.settingHint}>
        <ListRow
          icon={EyeOff}
          title={t.money.setting}
          trailing={<Switch checked={hidden} label={t.money.setting} onChange={setHidden} />}
        />
      </ListGroup>
    </FinanceSettingsSubpage>
  )
}
