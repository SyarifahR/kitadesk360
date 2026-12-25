import { useColors } from '@/theme';

import { AppText } from './AppText';

export function limitText(limit: number, what: string): string {
  return `This is a very long list, so only the ${limit} ${what} added last are shown and counted.`;
}

type Props = { limit: number; what: string };

export function LimitNote({ limit, what }: Props) {
  const colors = useColors();
  return (
    <AppText variant="caption" color={colors.textSecondary}>
      {limitText(limit, what)}
    </AppText>
  );
}
