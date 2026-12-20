import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Card,
  Chip,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  PrimaryButton,
  Screen,
  SelectField,
  TextField,
} from '@/components';
import { friendlyError, hasErrors } from '@/features/auth/logic';
import { goBack } from '@/lib/navigation';
import { useSession } from '@/store/session';
import { colors, spacing } from '@/theme';

import { updateOrganisation } from '../api';
import {
  canEditOrganisation,
  CURRENCIES,
  formatDays,
  formatTimeZone,
  normalizeTime,
  ORG_NAME_MAX,
  permissionLabel,
  TIME_ZONES,
  toggleDay,
  validateOrgName,
  validateWorkingHours,
  WEEKDAYS,
  type WorkingHoursErrors,
} from '../logic';
import type { Organisation } from '../model';

function withCurrent(list: readonly string[], current: string) {
  return list.includes(current) ? list : [current, ...list];
}

export function OrganisationScreen() {
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  if (!org || !member) return null;

  const editable = canEditOrganisation(member.permission);

  return (
    <Screen
      header={
        <GradientHeader
          title="Organisation"
          subtitle={editable ? 'Only you, the Owner, can change these.' : `You are ${permissionLabel(member.permission)}`}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/more')} />}
        />
      }
    >
      {editable ? <SettingsForm org={org} /> : <SettingsSummary org={org} />}
    </Screen>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText variant="body">{value}</AppText>
    </View>
  );
}

function SettingsSummary({ org }: { org: Organisation }) {
  return (
    <Card style={styles.card}>
      <SummaryLine label="Name" value={org.name} />
      <SummaryLine label="Time zone" value={formatTimeZone(org.timeZone)} />
      <SummaryLine label="Currency" value={org.currency} />
      <SummaryLine
        label="Working hours"
        value={`${org.workingHours.start} to ${org.workingHours.end}, ${formatDays(org.workingHours.days)}`}
      />
    </Card>
  );
}

type FormErrors = WorkingHoursErrors & { name?: string };

function SettingsForm({ org }: { org: Organisation }) {
  const [name, setName] = useState(org.name);
  const [timeZone, setTimeZone] = useState(org.timeZone);
  const [currency, setCurrency] = useState(org.currency);
  const [start, setStart] = useState(org.workingHours.start);
  const [end, setEnd] = useState(org.workingHours.end);
  const [days, setDays] = useState<number[]>(org.workingHours.days);
  const [errors, setErrors] = useState<FormErrors>({});
  const [message, setMessage] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const next: FormErrors = { ...validateWorkingHours({ start, end, days }) };
    const nameProblem = validateOrgName(name);
    if (nameProblem) next.name = nameProblem;
    setErrors(next);
    setMessage(null);
    if (hasErrors(next)) return;
    setBusy(true);
    try {
      const workingHours = { start: normalizeTime(start), end: normalizeTime(end), days };
      await updateOrganisation(org, { name, timeZone, currency, workingHours });
      setStart(workingHours.start);
      setEnd(workingHours.end);
      setMessage({ text: 'Settings saved.', tone: 'success' });
    } catch (e) {
      setMessage({ text: friendlyError(e), tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <TextField
        label="Organisation name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        maxLength={ORG_NAME_MAX}
        error={errors.name}
      />
      <SelectField
        label="Time zone"
        value={timeZone}
        options={withCurrent(TIME_ZONES, timeZone).map((tz) => ({ value: tz, label: formatTimeZone(tz) }))}
        onChange={setTimeZone}
      />
      <SelectField
        label="Currency"
        value={currency}
        options={withCurrent(CURRENCIES, currency).map((c) => ({ value: c, label: c }))}
        onChange={setCurrency}
      />
      <AppText variant="h3" accessibilityRole="header">
        Working hours
      </AppText>
      <View style={styles.times}>
        <View style={styles.time}>
          <TextField
            label="Start"
            value={start}
            onChangeText={setStart}
            placeholder="09:00"
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            error={errors.start}
          />
        </View>
        <View style={styles.time}>
          <TextField
            label="End"
            value={end}
            onChangeText={setEnd}
            placeholder="18:00"
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            error={errors.end}
          />
        </View>
      </View>
      <View style={styles.daysBlock}>
        <AppText variant="label">Working days</AppText>
        <View style={styles.days}>
          {WEEKDAYS.map((w) => (
            <Chip
              key={w.day}
              label={w.short}
              accessibilityLabel={w.long}
              selected={days.includes(w.day)}
              onPress={() => setDays((d) => toggleDay(d, w.day))}
            />
          ))}
        </View>
        {errors.days ? (
          <AppText variant="caption" color={colors.errorText}>
            {errors.days}
          </AppText>
        ) : null}
      </View>
      <FormMessage message={message?.text ?? null} tone={message?.tone} />
      <PrimaryButton label="Save settings" icon="check" onPress={save} loading={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
  },
  line: {
    gap: 2,
  },
  times: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  time: {
    flex: 1,
  },
  daysBlock: {
    gap: spacing.sm,
  },
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
