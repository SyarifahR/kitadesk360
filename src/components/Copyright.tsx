import { COPYRIGHT } from '@/config/brand';
import { useColors } from '@/theme';

import { AppText } from './AppText';

export function Copyright() {
  const colors = useColors();
  return (
    <AppText variant="caption" color={colors.textSecondary} align="center">
      {COPYRIGHT}
    </AppText>
  );
}
