import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useId, useState, type Ref } from 'react';
import { Pressable, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { layout, makeStyles, maxFontScale, radius, spacing, typography, useColors } from '@/theme';

import { AppText } from './AppText';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  helper?: string;
  password?: boolean;
  ref?: Ref<TextInputInstance>;
};

export function TextField({ label, error, helper, password = false, onFocus, onBlur, ref, ...rest }: TextFieldProps) {
  const colors = useColors();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const messageId = `field-msg-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const message = error ?? helper;

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <View
        style={[
          styles.field,
          rest.multiline ? styles.fieldMultiline : null,
          focused ? styles.focused : null,
          error ? styles.errored : null,
        ]}
      >
        <TextInput
          {...rest}
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={message}
          aria-describedby={message ? messageId : undefined}
          aria-invalid={error ? true : undefined}
          secureTextEntry={password && hidden}
          maxFontSizeMultiplier={maxFontScale}
          placeholderTextColor={colors.textSecondary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, rest.multiline ? styles.multiline : null]}
        />
        {password ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={4}
            style={styles.toggle}
          >
            <MaterialIcons name={hidden ? 'visibility' : 'visibility-off'} size={22} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {message ? (
        <AppText
          nativeID={messageId}
          variant="caption"
          color={error ? colors.errorText : colors.textSecondary}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
        >
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrapper: {
    gap: spacing.xs + 2,
  },
  field: {
    minHeight: layout.controlHeight,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
  },
  focused: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  errored: {
    borderColor: colors.errorText,
  },
  input: {
    ...typography.body,
    flex: 1,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: layout.controlHeight - 3,
  },
  multiline: {
    minHeight: 112,
    textAlignVertical: 'top',
  },
  fieldMultiline: {
    alignItems: 'stretch',
  },
  toggle: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
