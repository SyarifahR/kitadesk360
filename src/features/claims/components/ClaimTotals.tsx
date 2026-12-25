import { View } from 'react-native';

import { AppText } from '@/components';
import { formatMoney } from '@/lib/money';
import { makeStyles, spacing, useColors } from '@/theme';

import { STATUSES, statusLabels, type ClaimTotals as Totals } from '../logic';

export function ClaimTotals({ totals, currency }: { totals: Totals; currency: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {STATUSES.map((status) => {
        const amount = formatMoney(totals[status], currency);
        return (
          <View key={status} style={styles.cell} accessible accessibilityLabel={`${statusLabels[status]}: ${amount}`}>
            <AppText variant="caption" color={colors.textSecondary}>
              {statusLabels[status]}
            </AppText>
            <AppText variant="h3">{amount}</AppText>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { flexGrow: 1, flexBasis: 'auto', minWidth: 84 },
}));
