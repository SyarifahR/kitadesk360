export const BACKDROPS = ['plain', 'mist', 'waves', 'orbs', 'grid'] as const;
export type Backdrop = (typeof BACKDROPS)[number];

export const backdropLabels: Record<Backdrop, string> = {
  plain: 'Plain',
  mist: 'Mist',
  waves: 'Waves',
  orbs: 'Orbs',
  grid: 'Dot grid',
};

export const backdropDescriptions: Record<Backdrop, string> = {
  plain: 'A clean, flat background.',
  mist: 'A soft wash of colour from the top.',
  waves: 'Gentle lines along the edges.',
  orbs: 'Two blurred circles in the corners.',
  grid: 'A faint dot pattern.',
};

export const BACKDROP_MAX_OPACITY = 0.1;
