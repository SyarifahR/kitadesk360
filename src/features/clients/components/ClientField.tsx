import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, FormMessage, HeaderIconButton, PrimaryButton, TextButton, TextField } from '@/components';
import { friendlyError, hasErrors } from '@/features/auth/logic';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { createClient } from '../api';
import {
  cleanClient,
  CLIENT_LIMITS,
  clientSubtitle,
  EMPTY_CLIENT,
  findSimilar,
  searchClients,
  validateClient,
  type ClientDraft,
  type ClientErrors,
} from '../logic';
import { useClients } from '../useClients';

export type PickedClient = { clientId: string | null; clientName: string; clientPhone: string };

type Props = {
  orgId: string;
  uid: string;
  value: PickedClient;
  onChange: (value: PickedClient) => void;
  nameError?: string;
  phoneError?: string;
  listOnly?: boolean;
};

const ROWS = 40;
const NONE: PickedClient = { clientId: null, clientName: '', clientPhone: '' };

export function ClientField({ orgId, uid, value, onChange, nameError, phoneError, listOnly = false }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const chosen = !!value.clientId || !!value.clientName;

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">Client</AppText>
      <View style={[styles.field, nameError ? { borderColor: colors.errorText } : null]}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Client: ${chosen ? value.clientName : 'none chosen'}`}
          accessibilityHint="Opens your clients list"
          style={({ pressed }) => [styles.fieldMain, pressed && styles.pressed]}
        >
          <MaterialIcons name="person-outline" size={20} color={colors.textSecondary} aria-hidden />
          <View style={styles.flex}>
            <AppText variant="body" numberOfLines={1} color={chosen ? colors.textPrimary : colors.textSecondary}>
              {chosen ? value.clientName : 'Choose or add a client'}
            </AppText>
            {value.clientId && value.clientPhone ? (
              <AppText variant="caption" numberOfLines={1} color={colors.textSecondary}>
                {value.clientPhone}
              </AppText>
            ) : null}
          </View>
          {chosen ? null : <MaterialIcons name="expand-more" size={24} color={colors.textSecondary} aria-hidden />}
        </Pressable>
        {chosen ? (
          <Pressable onPress={() => onChange(NONE)} accessibilityRole="button" accessibilityLabel="Remove client" style={styles.clear}>
            <MaterialIcons name="close" size={20} color={colors.textSecondary} aria-hidden />
          </Pressable>
        ) : null}
      </View>
      {nameError ? (
        <AppText variant="caption" color={colors.errorText}>
          {nameError}
        </AppText>
      ) : null}
      {chosen && !value.clientId && !listOnly ? (
        <TextField
          label="Client phone"
          value={value.clientPhone}
          onChangeText={(clientPhone) => onChange({ ...value, clientPhone })}
          error={phoneError}
          helper="This name is only on this item. It is not in your clients list."
          maxLength={CLIENT_LIMITS.phone}
          keyboardType="phone-pad"
        />
      ) : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {open ? (
          <Picker
            orgId={orgId}
            uid={uid}
            listOnly={listOnly}
            onClose={() => setOpen(false)}
            onPick={(picked) => {
              onChange(picked);
              setOpen(false);
            }}
          />
        ) : null}
      </Modal>
    </View>
  );
}

function Picker({ orgId, uid, listOnly, onPick, onClose }: { orgId: string; uid: string; listOnly: boolean; onPick: (value: PickedClient) => void; onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { clients, error } = useClients(orgId);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<ClientDraft | null>(null);
  const [errors, setErrors] = useState<ClientErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const typed = search.trim().slice(0, CLIENT_LIMITS.name);
  const matches = searchClients(clients ?? [], search);
  const similar = draft ? findSimilar(clients ?? [], draft) : null;

  const pick = (id: string, name: string, phone: string | null) => onPick({ clientId: id, clientName: name, clientPhone: phone ?? '' });
  const change = (patch: Partial<ClientDraft>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setErrors({});
  };

  const add = async () => {
    if (!draft) return;
    const found = validateClient(draft);
    setErrors(found);
    if (hasErrors(found)) return;
    setSaving(true);
    setProblem(null);
    try {
      const fields = cleanClient(draft);
      pick(await createClient(orgId, uid, fields), fields.name, fields.phone);
    } catch (e) {
      setProblem(friendlyError(e));
      setSaving(false);
    }
  };

  return (
    <View style={[styles.sheet, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom }]}>
      <View style={styles.sheetInner}>
        <View style={styles.head}>
          <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
            {draft ? 'New client' : 'Choose a client'}
          </AppText>
          <View style={styles.close}>
            <HeaderIconButton icon="close" label="Close" onPress={onClose} />
          </View>
        </View>
        {draft ? (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.flex} contentContainerStyle={styles.form}>
              <TextField label="Name" value={draft.name} onChangeText={(name) => change({ name })} error={errors.name} maxLength={CLIENT_LIMITS.name} autoCapitalize="words" />
              <TextField label="Phone" value={draft.phone} onChangeText={(phone) => change({ phone })} error={errors.phone} maxLength={CLIENT_LIMITS.phone} keyboardType="phone-pad" />
              <TextField label="Company" value={draft.company} onChangeText={(company) => change({ company })} error={errors.company} maxLength={CLIENT_LIMITS.company} autoCapitalize="words" />
              {similar ? (
                <TextButton label={`Use ${similar.name}, already in the list`} icon="person-outline" onPress={() => pick(similar.id, similar.name, similar.phone)} />
              ) : null}
              <TextButton label="Back to the list" onPress={() => setDraft(null)} disabled={saving} />
              <AppText variant="caption" color={colors.textSecondary}>
                Everyone in your team can see the clients list.
              </AppText>
            </ScrollView>
            <View style={styles.save}>
              <FormMessage message={problem} />
              <PrimaryButton label="Add client" icon="check" onPress={() => void add()} loading={saving} />
            </View>
          </>
        ) : (
          <>
            <TextField label="Search or type a name" value={search} onChangeText={setSearch} maxLength={CLIENT_LIMITS.name} autoCapitalize="words" autoCorrect={false} />
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
              <Option icon="person-add-alt" title={typed ? `Add “${typed}” to Clients` : 'Add a new client'} onPress={() => setDraft({ ...EMPTY_CLIENT, name: typed })} />
              {typed && !listOnly ? (
                <Option icon="edit-note" title={`Use “${typed}” on this item only`} onPress={() => onPick({ clientId: null, clientName: typed, clientPhone: '' })} />
              ) : null}
              {error ? <FormMessage message="Could not load your clients. Check your connection." /> : null}
              {clients == null && !error ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading clients" /> : null}
              {matches.slice(0, ROWS).map((c) => (
                <Option key={c.id} icon="person-outline" title={c.name} subtitle={clientSubtitle(c)} onPress={() => pick(c.id, c.name, c.phone)} />
              ))}
              {matches.length > ROWS ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  {matches.length - ROWS} more. Type a name to find them.
                </AppText>
              ) : null}
            </ScrollView>
          </>
        )}
      </View>
    </View>
  );
}

function Option({ icon, title, subtitle, onPress }: { icon: 'person-outline' | 'person-add-alt' | 'edit-note'; title: string; subtitle?: string; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const special = icon !== 'person-outline';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={22} color={special ? colors.primary : colors.textSecondary} aria-hidden />
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={1} color={special ? colors.primary : colors.textPrimary}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" numberOfLines={1} color={colors.textSecondary}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  wrapper: { gap: spacing.sm },
  flex: { flex: 1 },
  field: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  fieldMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  clear: {
    width: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.primaryLight },
  sheet: { flex: 1, backgroundColor: colors.background },
  sheetInner: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    gap: spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  close: { paddingLeft: 12, borderRadius: radius.pill, backgroundColor: colors.gradientStart },
  form: { gap: spacing.lg, paddingBottom: spacing.xl },
  save: { gap: spacing.sm, paddingBottom: spacing.sm },
  list: { gap: spacing.xs, paddingBottom: spacing.xl },
  option: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
}));
