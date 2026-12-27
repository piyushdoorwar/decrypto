// The colours a team can choose (TEAM-02, LOOK-21). `text` is what can be read on top of it.
export const INK = '#17152B';
export const WHITE = '#FFFFFF';

export const COLOURS = {
  marigold: { name: 'Marigold', fill: '#F7A81B', text: INK },
  indigo: { name: 'Indigo', fill: '#2B3A9B', text: WHITE },
  plum: { name: 'Plum', fill: '#7A2673', text: WHITE },
  sky: { name: 'Sky', fill: '#7CC8F2', text: INK },
  pink: { name: 'Pink', fill: '#F59ABF', text: INK },
} as const;

export type Colour = keyof typeof COLOURS;
export const COLOUR_KEYS = Object.keys(COLOURS) as Colour[];
