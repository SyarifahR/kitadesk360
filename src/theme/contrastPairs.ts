import { BACKDROP_MAX_OPACITY } from './backdrops';
import { ACCENTS, buildColors, COLOR_SCHEMES, headerSubtitleOpacity, type ThemeColors } from './colors';
import { blend } from './contrast';

export type TextPair = { name: string; text: string; background: string };

function onEach(textName: string, text: string, surfaces: Record<string, string>): TextPair[] {
  return Object.entries(surfaces).map(([bgName, background]) => ({
    name: `${textName} on ${bgName}`,
    text,
    background,
  }));
}

export function pairsFor(colors: ThemeColors): TextPair[] {
  const screens = {
    background: colors.background,
    backdrop: blend(colors.primary, colors.background, BACKDROP_MAX_OPACITY),
    backdropSecond: blend(colors.meeting, colors.background, BACKDROP_MAX_OPACITY),
  };
  const surfaces = {
    ...screens,
    surface: colors.surface,
    surfaceMuted: colors.surfaceMuted,
    primaryLight: colors.primaryLight,
  };
  const fills = {
    primary: colors.primary,
    appointment: colors.appointment,
    meeting: colors.meeting,
    task: colors.task,
    error: colors.error,
  };
  return [
    ...onEach('textPrimary', colors.textPrimary, surfaces),
    ...onEach('textSecondary', colors.textSecondary, surfaces),
    ...onEach('primary', colors.primary, surfaces),
    ...onEach('errorText', colors.errorText, surfaces),
    ...onEach('successText', colors.successText, { ...screens, surface: colors.surface }),
    ...onEach('warningText', colors.warningText, { ...screens, surface: colors.surface }),
    ...onEach('textOnPrimary', colors.textOnPrimary, fills),
    ...onEach('textOnHeader', colors.textOnHeader, { gradientStart: colors.gradientStart, gradientEnd: colors.gradientEnd }),
    { name: 'successText on successTint', text: colors.successText, background: colors.successTint },
    { name: 'warningText on warningTint', text: colors.warningText, background: colors.warningTint },
    { name: 'errorText on errorTint', text: colors.errorText, background: colors.errorTint },
    { name: 'appointment on appointmentTint', text: colors.appointment, background: colors.appointmentTint },
    { name: 'meeting on meetingTint', text: colors.meeting, background: colors.meetingTint },
    { name: 'task on taskTint', text: colors.task, background: colors.taskTint },
    {
      name: 'header subtitle on gradientStart',
      text: blend(colors.textOnHeader, colors.gradientStart, headerSubtitleOpacity),
      background: colors.gradientStart,
    },
    {
      name: 'header subtitle on gradientEnd',
      text: blend(colors.textOnHeader, colors.gradientEnd, headerSubtitleOpacity),
      background: colors.gradientEnd,
    },
  ];
}

export const textPairs: TextPair[] = COLOR_SCHEMES.flatMap((scheme) =>
  ACCENTS.flatMap((accent) =>
    pairsFor(buildColors(scheme, accent)).map((p) => ({ ...p, name: `${scheme} ${accent}: ${p.name}` })),
  ),
);
