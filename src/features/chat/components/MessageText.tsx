import { StyleSheet } from 'react-native';

import { AppText, LinkText } from '@/components';
import { typography, useColors } from '@/theme';

type Props = { text: string; usernames: Set<string>; onLinkError?: () => void };

export function MessageText({ text, usernames, onLinkError }: Props) {
  const colors = useColors();
  return (
    <AppText variant="bodySmall">
      {text.split(/((?<![a-z0-9_./])@[a-z0-9_]+)/gi).map((part, index) =>
        part.startsWith('@') && usernames.has(part.slice(1).toLowerCase()) ? (
          <AppText key={index} variant="bodySmall" color={colors.primary} style={styles.mention}>
            {part}
          </AppText>
        ) : part ? (
          <LinkText key={index} variant="bodySmall" text={part} onLinkError={onLinkError} />
        ) : null,
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  mention: {
    fontFamily: typography.label.fontFamily,
  },
});
