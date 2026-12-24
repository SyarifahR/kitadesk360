import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { AppText, Card } from '@/components';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { COMMENT_CHOICES, type CommentChoice } from '../logic';

type Props = {
  title: string;
  value: CommentChoice;
  labels: Record<CommentChoice, { title: string; detail: string }>;
  onChange: (choice: CommentChoice) => void;
};

export function ChoiceCard({ title, value, labels, onChange }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        {title}
      </AppText>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {COMMENT_CHOICES.map((choice) => {
          const selected = value === choice;
          const label = labels[choice];
          return (
            <Pressable
              key={choice}
              onPress={() => onChange(choice)}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={`${label.title}. ${label.detail}`}
              style={[styles.option, selected && styles.selected]}
            >
              <MaterialIcons
                name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
                size={22}
                color={selected ? colors.primary : colors.textSecondary}
                aria-hidden
              />
              <View style={styles.text}>
                <AppText variant="label">{label.title}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  {label.detail}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.md,
  },
  text: {
    flex: 1,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + spacing.sm,
    padding: spacing.md,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  selected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
}));
