import type { ChipTone } from '@/components';
import type { ThemeColors } from '@/theme';

import type { Status } from './logic';

export const statusTones: Record<Status, ChipTone> = {
  achieved: 'success',
  onTrack: 'primary',
  behind: 'warning',
  missed: 'warning',
  ahead: 'neutral',
  none: 'neutral',
};

export function ringColor(status: Status, colors: ThemeColors): string {
  if (status === 'achieved') return colors.success;
  if (status === 'behind' || status === 'missed') return colors.warning;
  return colors.primary;
}
