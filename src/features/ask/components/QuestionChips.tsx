import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { questionIcons, questionLabels, QUESTIONS, shortLabels, type Question } from '../logic';

export function QuestionChips({ value, onChange }: { value: Question; onChange: (question: Question) => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Questions">
      {QUESTIONS.map((question) => {
        const selected = question === value;
        const color = selected ? colors.textOnPrimary : colors.textPrimary;
        return (
          <Pressable
            key={question}
            onPress={() => onChange(question)}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={questionLabels[question]}
            hitSlop={3}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed, selected && styles.selected]}
          >
            <MaterialIcons name={questionIcons[question]} size={18} color={selected ? colors.textOnPrimary : colors.primary} aria-hidden />
            <AppText variant="caption" color={color} style={styles.text}>
              {shortLabels[question]}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flexGrow: 1,
    flexBasis: '47%',
    minHeight: 42,
    paddingHorizontal: spacing.md,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  text: { flexShrink: 1 },
  pressed: { backgroundColor: colors.primaryLight },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
}));
