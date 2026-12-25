export const BACKDROPS = ['plain', 'mist', 'waves', 'orbs', 'grid', 'facets'] as const;
export type Backdrop = (typeof BACKDROPS)[number];

export const backdropLabels: Record<Backdrop, string> = {
  plain: 'Plain',
  mist: 'Mist',
  waves: 'Waves',
  orbs: 'Orbs',
  grid: 'Dots',
  facets: 'Triangles',
};

export const backdropDescriptions: Record<Backdrop, string> = {
  plain: 'One flat colour.',
  mist: 'Two colours that melt into each other.',
  waves: 'Rolling waves at the bottom of the screen.',
  orbs: 'Big circles in the corners.',
  grid: 'Rows of dots all over.',
  facets: 'A pattern of triangles.',
};
