import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AppText, FormMessage, IconCircle, ProgressBar, SecondaryButton, TextButton } from '@/components';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { ReaderError, type ReadProgress } from '../scan/reader.types';
import { chooseReceiptPhoto, hasCamera, takeReceiptPhoto } from '../scan/receiptPhoto';
import { readReceiptText, type ReceiptFacts } from '../scan/receiptText';
import { useReceiptReader } from '../scan/useReceiptReader';

type State =
  | { kind: 'ready' }
  | { kind: 'opening' }
  | { kind: 'reading'; progress: ReadProgress }
  | { kind: 'done'; message: string }
  | { kind: 'problem'; message: string };

const DENIED = 'The camera is switched off for this app. Allow it in your phone’s settings, or choose a photo.';
const BAD_PHOTO = 'Could not open that photo. Try another one.';
const OFFLINE = 'The receipt reader needs the internet the first time. Connect and try again, or type the details in.';
const UNREADABLE = 'Could not read this receipt. Try a clearer photo, or type the details in.';

export function ReceiptScan({ onRead }: { onRead: (facts: ReceiptFacts) => string }) {
  const colors = useColors();
  const styles = useStyles();
  const reader = useReceiptReader();
  const [state, setState] = useState<State>({ kind: 'ready' });
  const run = useRef(0);

  useEffect(
    () => () => {
      run.current = -1;
    },
    [],
  );

  const scan = async (pick: typeof takeReceiptPhoto) => {
    run.current += 1;
    const id = run.current;
    const show = (next: State) => {
      if (run.current === id) setState(next);
    };
    show({ kind: 'opening' });
    let photo;
    try {
      photo = await pick();
    } catch {
      show({ kind: 'problem', message: BAD_PHOTO });
      return;
    }
    if (photo.status !== 'ok') {
      show(photo.status === 'denied' ? { kind: 'problem', message: DENIED } : { kind: 'ready' });
      return;
    }
    try {
      const text = await reader.read(photo.base64, (progress) => show({ kind: 'reading', progress }));
      if (run.current === id) setState({ kind: 'done', message: onRead(readReceiptText(text)) });
    } catch (e) {
      show({ kind: 'problem', message: e instanceof ReaderError && e.offline ? OFFLINE : UNREADABLE });
    }
  };

  const stop = () => {
    run.current += 1;
    setState({ kind: 'ready' });
  };

  const reading = state.kind === 'reading' && state.progress.stage === 'reading';

  return (
    <View style={styles.box}>
      {reader.host}
      <View style={styles.row}>
        <IconCircle icon="document-scanner" size={20} />
        <View style={styles.flex}>
          <AppText variant="label">Scan the receipt</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            It fills in the amount and date. The photo stays on this device and is not saved.
          </AppText>
        </View>
      </View>
      {state.kind === 'reading' ? (
        <View style={styles.progress} accessibilityLiveRegion="polite">
          <AppText variant="caption" color={colors.textSecondary}>
            {reading ? 'Reading the receipt…' : 'Getting the reader ready. The first time takes longer.'}
          </AppText>
          <ProgressBar value={reading ? state.progress.value : 0.05} label="Reading the receipt" />
          <TextButton label="Stop" onPress={stop} />
        </View>
      ) : (
        <View style={styles.actions}>
          {hasCamera ? <SecondaryButton label="Take photo" icon="photo-camera" onPress={() => void scan(takeReceiptPhoto)} disabled={state.kind === 'opening'} style={styles.flex} /> : null}
          <SecondaryButton label="Choose photo" icon="photo-library" onPress={() => void scan(chooseReceiptPhoto)} disabled={state.kind === 'opening'} style={styles.flex} />
        </View>
      )}
      {state.kind === 'done' ? (
        <AppText variant="bodySmall" color={colors.successText} accessibilityLiveRegion="polite">
          {state.message}
        </AppText>
      ) : null}
      <FormMessage message={state.kind === 'problem' ? state.message : null} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: { gap: spacing.md, padding: spacing.md, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  progress: { gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
}));
