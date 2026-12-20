import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SelectField, TextField } from '@/components';
import { useMembers } from '@/features/organisation/useMembers';
import { useSession } from '@/store/session';
import { spacing } from '@/theme';

import { displayJobTitle, jobTitleChoices, jobTitleFromChoice, LIMITS, titleCase, type JobTitle } from '../logic';

type Props = {
  value: JobTitle | null;
  other: string;
  error?: string;
  onChange: (value: JobTitle) => void;
  onChangeOther: (value: string) => void;
};

const NONE = '__none__';
const TYPE_OWN = '__other__';

export function JobTitlePicker({ value, other, error, onChange, onChangeOther }: Props) {
  const orgId = useSession((s) => s.org?.id ?? null);
  const { members } = useMembers(orgId);
  const [typing, setTyping] = useState(false);
  const choices = jobTitleChoices((members ?? []).map((m) => displayJobTitle(m)));
  const current = value === null ? NONE : value !== 'Other' ? value : !typing && choices.includes(other) ? other : TYPE_OWN;
  const options = [
    ...(value === null ? [{ value: NONE, label: 'Choose your job title' }] : []),
    ...choices.map((c) => ({ value: c, label: c })),
    { value: TYPE_OWN, label: 'Other (type your own)' },
  ];

  const choose = (choice: string) => {
    if (choice === NONE) return;
    if (choice === TYPE_OWN) {
      setTyping(true);
      onChange('Other');
      onChangeOther('');
      return;
    }
    setTyping(false);
    const next = jobTitleFromChoice(choice);
    onChange(next.jobTitle);
    onChangeOther(next.jobTitleOther);
  };

  return (
    <View style={styles.wrapper}>
      <SelectField label="Job title" value={current} options={options} onChange={choose} error={current === TYPE_OWN ? undefined : error} />
      {current === TYPE_OWN ? (
        <TextField
          label="Your job title"
          value={other}
          onChangeText={(text) => onChangeOther(titleCase(text))}
          maxLength={LIMITS.jobTitleOtherMax}
          autoCapitalize="words"
          helper="For example Project Lead or Key Account Executive."
          error={error}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
});
