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
  SaveBar,
  Screen,
  SelectField,
  SwitchRow,
  TimeField,
  TextField,
} from '@/components';
import { friendlyError, hasErrors } from '@/features/auth/logic';
import { parseRate } from '@/features/deals/logic';
import { useLiveDraft } from '@/lib/changes';
import { goBack } from '@/lib/navigation';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { updateOrganisation } from '../api';
import {
  canEditOrganisation,
  CURRENCIES,
  formatDays,
  formatTime12,
  formatTimeZone,
  ORG_NAME_MAX,
  permissionLabel,
  TIME_ZONES,
  toggleDay,
  validateOrgName,
  validateWorkingHours,
  WEEKDAYS,
  type WorkingHoursErrors,
} from '../logic';
import type { Organisation, SalesVisibility } from '../model';

const VISIBILITY = [
  { value: 'team', label: 'Everyone in the team' },
  { value: 'leaders', label: 'Only the person and Leaders' },
] as const satisfies readonly { value: SalesVisibility; label: string }[];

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
  const colors = useColors();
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
        value={`${formatTime12(org.workingHours.start)} to ${formatTime12(org.workingHours.end)}, ${formatDays(org.workingHours.days)}`}
      />
      <SummaryLine label="Who can see sales numbers" value={VISIBILITY.find((v) => v.value === org.salesVisibility)?.label ?? ''} />
      <SummaryLine label="Commission rate" value={org.commissionRate ? `${org.commissionRate}%` : 'Not set'} />
      <SummaryLine label="Leaderboard" value={org.leaderboard ? 'On' : 'Off'} />
    </Card>
  );
}

type FormErrors = WorkingHoursErrors & { name?: string; rate?: string };

const NO_GROUPS = [] as const;

function settingsDraft(org: Organisation) {
  return {
    name: org.name,
    timeZone: org.timeZone,
    currency: org.currency,
    start: org.workingHours.start,
    end: org.workingHours.end,
    days: org.workingHours.days,
    visibility: org.salesVisibility,
    rate: org.commissionRate ? String(org.commissionRate) : '',
    leaderboard: org.leaderboard,
  };
}

type SettingsDraft = ReturnType<typeof settingsDraft>;

function SettingsForm({ org }: { org: Organisation }) {
  const colors = useColors();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useLiveDraft(org, () => settingsDraft(org), settingsDraft, NO_GROUPS, busy);
  const { name, timeZone, currency, start, end, days, visibility, rate, leaderboard } = draft;
  const set = (patch: Partial<SettingsDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [message, setMessage] = useState<{ text: string; tone: 'success' | 'error'; form: string } | null>(null);
  const form = JSON.stringify(draft);
  const shown = message?.form === form ? message : null;

  const save = async () => {
    const next: FormErrors = { ...validateWorkingHours({ start, end, days }) };
    const nameProblem = validateOrgName(name);
    if (nameProblem) next.name = nameProblem;
    const commissionRate = parseRate(rate);
    if (commissionRate == null) next.rate = 'Enter a number from 0 to 100, for example 2.5.';
    setErrors(next);
    setMessage(null);
    if (hasErrors(next) || commissionRate == null) {
      setMessage({ text: 'Please fix the highlighted fields.', tone: 'error', form });
      return;
    }
    setBusy(true);
    try {
      await updateOrganisation(org, { name, timeZone, currency, workingHours: { start, end, days }, salesVisibility: visibility, commissionRate, leaderboard });
      setMessage({ text: 'Settings saved.', tone: 'success', form });
    } catch (e) {
      setMessage({ text: friendlyError(e), tone: 'error', form });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <TextField
        label="Organisation name"
        value={name}
        onChangeText={(name) => set({ name })}
        autoCapitalize="words"
        maxLength={ORG_NAME_MAX}
        error={errors.name}
      />
      <SelectField
        label="Time zone"
        value={timeZone}
        options={withCurrent(TIME_ZONES, timeZone).map((tz) => ({ value: tz, label: formatTimeZone(tz) }))}
        onChange={(timeZone) => set({ timeZone })}
      />
      <SelectField
        label="Currency"
        value={currency}
        options={withCurrent(CURRENCIES, currency).map((c) => ({ value: c, label: c }))}
        onChange={(currency) => set({ currency })}
      />
      <AppText variant="h3" accessibilityRole="header">
        Working hours
      </AppText>
      <View style={styles.times}>
        <View style={styles.time}>
          <TimeField label="Start" value={start} onChange={(start) => set({ start })} error={errors.start} />
        </View>
        <View style={styles.time}>
          <TimeField label="End" value={end} after={start} onChange={(end) => set({ end })} error={errors.end} />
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
              onPress={() => set({ days: toggleDay(days, w.day) })}
            />
          ))}
        </View>
        {errors.days ? (
          <AppText variant="caption" color={colors.errorText}>
            {errors.days}
          </AppText>
        ) : null}
      </View>
      <AppText variant="h3" accessibilityRole="header">
        Sales
      </AppText>
      <View style={styles.daysBlock}>
        <SelectField label="Who can see sales numbers" value={visibility} options={VISIBILITY} onChange={(visibility) => set({ visibility })} />
        <AppText variant="caption" color={colors.textSecondary}>
          Covers deals, revenue and KPIs. Leaders and you always see everything.
        </AppText>
      </View>
      <TextField
        label="Commission rate (%)"
        value={rate}
        onChangeText={(rate) => set({ rate })}
        keyboardType="decimal-pad"
        maxLength={6}
        placeholder="e.g. 2.5"
        error={errors.rate}
        helper="Used to estimate commission on won deals. Leave it empty to hide commission."
      />
      <SwitchRow title="Leaderboard" subtitle="Ranks the team on the KPIs page by how much of their targets they reached." value={leaderboard} onChange={(leaderboard) => set({ leaderboard })} />
      <SaveBar saving={busy}>
        <FormMessage message={shown?.text ?? null} tone={shown?.tone} />
        <PrimaryButton label="Save settings" icon="check" onPress={save} loading={busy} />
      </SaveBar>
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
