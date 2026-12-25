import { router } from 'expo-router';

import { AppText, SecondaryButton } from '@/components';
import { monthLabel } from '@/lib/month';
import { useColors } from '@/theme';

import type { Targets } from '../logic';

type Props = { uid: string; month: string; saved: Targets | null; mine: boolean; leads: boolean; name: string; editable: boolean };

export function TargetActions({ uid, month, saved, mine, leads, name, editable }: Props) {
  const colors = useColors();
  const open = () => router.push({ pathname: '/kpi-form', params: { uid, month } });
  const proposed = saved?.proposal != null;
  if (!editable) return null;
  if (leads) {
    return (
      <>
        {proposed ? (
          <AppText variant="bodySmall" color={colors.warningText}>
            {mine ? 'You' : name} proposed targets for {monthLabel(month)}.
          </AppText>
        ) : null}
        <SecondaryButton label={proposed ? 'Review proposed targets' : saved?.targets ? 'Change targets' : 'Set targets'} icon="flag" onPress={open} />
      </>
    );
  }
  if (!mine) return null;
  return (
    <>
      <AppText variant="bodySmall" color={colors.textSecondary}>
        {proposed ? 'You proposed targets. A Leader or the Owner has to agree before they count.' : 'Leaders set your targets. You can propose your own.'}
      </AppText>
      <SecondaryButton label={proposed ? 'Change my proposal' : 'Propose my targets'} icon="flag" onPress={open} />
    </>
  );
}
