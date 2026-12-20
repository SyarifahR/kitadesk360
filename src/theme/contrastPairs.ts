import { colors, headerSubtitleOpacity } from './colors';
import { blend } from './contrast';

export type TextPair = { name: string; text: string; background: string };

const lightSurfaces = {
  background: colors.background,
  surface: colors.surface,
  surfaceMuted: colors.surfaceMuted,
  primaryLight: colors.primaryLight,
} as const;

const darkFills = {
  navy900: colors.navy900,
  navy700: colors.navy700,
  primary: colors.primary,
  appointment: colors.appointment,
  meeting: colors.meeting,
  task: colors.task,
  error: colors.error,
} as const;

function onEach(textName: string, text: string, surfaces: Record<string, string>): TextPair[] {
  return Object.entries(surfaces).map(([bgName, background]) => ({
    name: `${textName} on ${bgName}`,
    text,
    background,
  }));
}

export const textPairs: TextPair[] = [
  ...onEach('textPrimary', colors.textPrimary, lightSurfaces),
  ...onEach('textSecondary', colors.textSecondary, lightSurfaces),
  ...onEach('primary', colors.primary, lightSurfaces),
  ...onEach('errorText', colors.errorText, lightSurfaces),
  ...onEach('successText', colors.successText, { surface: colors.surface, background: colors.background }),
  ...onEach('warningText', colors.warningText, { surface: colors.surface, background: colors.background }),
  ...onEach('textOnPrimary', colors.textOnPrimary, darkFills),
  { name: 'successText on successTint', text: colors.successText, background: colors.successTint },
  { name: 'warningText on warningTint', text: colors.warningText, background: colors.warningTint },
  { name: 'errorText on errorTint', text: colors.errorText, background: colors.errorTint },
  { name: 'appointment on appointmentTint', text: colors.appointment, background: colors.appointmentTint },
  { name: 'meeting on meetingTint', text: colors.meeting, background: colors.meetingTint },
  { name: 'task on taskTint', text: colors.task, background: colors.taskTint },
  {
    name: 'header subtitle on gradientStart',
    text: blend(colors.white, colors.gradientStart, headerSubtitleOpacity),
    background: colors.gradientStart,
  },
  {
    name: 'header subtitle on gradientEnd',
    text: blend(colors.white, colors.gradientEnd, headerSubtitleOpacity),
    background: colors.gradientEnd,
  },
];
