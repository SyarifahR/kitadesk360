import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText, Card, Chip, FormMessage, TextButton } from '@/components';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { questionLabels, type Answer, type AnswerRow, type Question, type Target } from '../logic';

const FIRST_ROWS = 8;

type Props = { question: Question; answer: Answer | null; error: boolean; note?: string | null; onOpen: (target: Target) => void };

export function AnswerCard({ question, answer, error, note, onOpen }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [all, setAll] = useState(false);
  if (error) return <FormMessage message="Could not load the answer. Check your connection." />;
  const rows = answer?.rows ?? [];
  const shown = all ? rows : rows.slice(0, FIRST_ROWS);

  return (
    <Card style={styles.card}>
      <AppText variant="caption" color={colors.textSecondary}>
        {questionLabels[question]}
      </AppText>
      {answer ? (
        <AppText variant="h3" accessibilityRole="header" accessibilityLiveRegion="polite">
          {answer.headline}
        </AppText>
      ) : (
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Finding the answer" />
      )}
      {shown.length > 0 ? (
        <View>
          {shown.map((row, index) => (
            <Row key={row.key} row={row} first={index === 0} onOpen={onOpen} />
          ))}
        </View>
      ) : null}
      {rows.length > shown.length ? <TextButton label={`Show all ${rows.length}`} onPress={() => setAll(true)} /> : null}
      {answer && note ? (
        <AppText variant="caption" color={colors.textSecondary}>
          {note}
        </AppText>
      ) : null}
    </Card>
  );
}

function Row({ row, first, onOpen }: { row: AnswerRow; first: boolean; onOpen: (target: Target) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { title, detail, value, chip, alert, target } = row;
  return (
    <Pressable
      onPress={target ? () => onOpen(target) : undefined}
      disabled={!target}
      accessibilityRole={target ? 'button' : undefined}
      accessibilityLabel={[title, value, chip?.label, detail].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, !first && styles.line, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <AppText variant="label">{title}</AppText>
        <AppText variant="caption" color={alert ? colors.errorText : colors.textSecondary}>
          {detail}
        </AppText>
      </View>
      <View style={styles.side}>
        {value ? <AppText variant="label">{value}</AppText> : null}
        {chip ? <Chip label={chip.label} tone={chip.tone} /> : null}
      </View>
      {target ? <MaterialIcons name="chevron-right" size={20} color={colors.textSecondary} aria-hidden /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.sm, padding: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouchTarget,
    paddingVertical: spacing.sm,
    borderRadius: radius.control,
  },
  line: { borderTopWidth: 1, borderTopColor: colors.border, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  pressed: { backgroundColor: colors.primaryLight },
  flex: { flex: 1, gap: 2 },
  side: { alignItems: 'flex-end', gap: 2 },
}));
