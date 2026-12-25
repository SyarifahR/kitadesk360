import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, Card, Chip, ProgressRing } from '@/components';
import { makeStyles, spacing, useColors } from '@/theme';

import { lineText, measureHints, measureLabels, percentOf, statusLabels, type Line, type Measure } from '../logic';
import { ringColor, statusTones } from '../tone';
import type { PersonKpis } from '../useKpis';

const icons: Record<Measure, ComponentProps<typeof MaterialIcons>['name']> = {
  revenue: 'payments',
  deals: 'emoji-events',
  leads: 'person-add-alt',
  meetings: 'groups',
  followUps: 'phone-callback',
};

type Props = { title: string; kpis: PersonKpis; currency: string; children?: ReactNode };

export function KpiCard({ title, kpis, currency, children }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const { progress, overall } = kpis;
  const percent = overall.part == null ? null : percentOf(overall.part);
  const conversion =
    progress.conversion == null ? 'Conversion rate: no closed deals yet' : `Conversion rate ${progress.conversion}% (${progress.won} won, ${progress.lost} lost)`;

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <ProgressRing size={72} value={overall.part ?? 0} color={ringColor(overall.status, colors)} label={percent == null ? 'No targets yet' : 'All targets together'}>
          <AppText variant="label" maxFontSizeMultiplier={1}>
            {percent == null ? '–' : `${percent}%`}
          </AppText>
        </ProgressRing>
        <View style={styles.head}>
          <AppText variant="h3" accessibilityRole="header">
            {title}
          </AppText>
          <View style={styles.chip}>
            <Chip label={overall.status === 'none' ? 'No targets yet' : statusLabels[overall.status]} tone={statusTones[overall.status]} />
          </View>
          <AppText variant="caption" color={colors.textSecondary}>
            {conversion}
          </AppText>
        </View>
      </View>
      {overall.lines.map((line) => (
        <MeasureRow key={line.measure} line={line} currency={currency} />
      ))}
      {children}
    </Card>
  );
}

function MeasureRow({ line, currency }: { line: Line; currency: string }) {
  const colors = useColors();
  const styles = useStyles();
  const text = lineText(line, currency);
  const aimed = line.target > 0;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${measureLabels[line.measure]}: ${text}${aimed ? `, ${percentOf(line.part)}%` : ''}, ${statusLabels[line.status]}. ${measureHints[line.measure]}`}
    >
      <ProgressRing size={40} value={line.part} color={ringColor(line.status, colors)} label={measureLabels[line.measure]}>
        <MaterialIcons name={icons[line.measure]} size={18} color={colors.textSecondary} aria-hidden />
      </ProgressRing>
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={1}>
          {measureLabels[line.measure]}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {text}
        </AppText>
      </View>
      <Chip label={statusLabels[line.status]} tone={statusTones[line.status]} />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  card: { gap: spacing.md, padding: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  head: { flex: 1, gap: spacing.xs },
  chip: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
}));
