import { Linking, StyleSheet } from 'react-native';

import { splitLinks } from '@/lib/links';
import { useColors } from '@/theme';

import { AppText, type AppTextProps } from './AppText';

type Props = Omit<AppTextProps, 'children'> & { text: string; onLinkError?: () => void };

export function LinkText({ text, onLinkError, ...rest }: Props) {
  const colors = useColors();
  return (
    <AppText {...rest}>
      {splitLinks(text).map((part, index) =>
        part.url ? (
          <AppText
            key={index}
            variant={rest.variant}
            color={colors.primary}
            accessibilityRole="link"
            onPress={() => {
              Linking.openURL(part.url as string).catch(() => onLinkError?.());
            }}
            style={styles.link}
          >
            {part.text}
          </AppText>
        ) : (
          part.text
        ),
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  link: {
    textDecorationLine: 'underline',
  },
});
