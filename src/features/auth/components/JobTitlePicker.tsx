import { StyleSheet, View } from 'react-native';

import { AppText, Chip, TextField } from '@/components';
import { spacing, useColors } from '@/theme';

import { JOB_TITLES, LIMITS, type JobTitle } from '../logic';

type Props = {
  value: JobTitle | null;
  other: string;
  error?: string;
  onChange: (value: JobTitle) => void;
  onChangeOther: (value: string) => void;
};

export function JobTitlePicker({ value, other, error, onChange, onChangeOther }: Props) {
  const colors = useColors();
  return (
    <View style={styles.wrapper}>
      <AppText variant="label" nativeID="job-title-label">
        Job title
      </AppText>
      <View style={styles.chips} accessibilityRole="radiogroup" aria-labelledby="job-title-label">
        {JOB_TITLES.map((title) => (
          <Chip key={title} label={title} tone="neutral" selected={value === title} onPress={() => onChange(title)} />
        ))}
      </View>
      {value === 'Other' ? (
        <TextField
          label="Your job title"
          value={other}
          onChangeText={onChangeOther}
          maxLength={LIMITS.jobTitleOtherMax}
          autoCapitalize="words"
          error={error}
        />
      ) : error ? (
        <AppText variant="caption" color={colors.errorText} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
  },
});
