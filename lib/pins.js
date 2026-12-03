/**
 * The five pushpin colours, defined once. Cards, map markers and map list
 * entries all take their colour from here, so a pin that is red on the map is
 * the same red on its card. No teal: teal is reserved for things you can click.
 */
export const PIN_ORDER = ['red', 'blue', 'green', 'yellow', 'violet'];

export const PIN_HEX = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308',
  violet: '#8b5cf6',
};

/** Highlight and shade for the domed pushpin head. */
export const PIN_GRADIENT = {
  red: 'radial-gradient(circle at 40% 35%, #f87171, #dc2626)',
  blue: 'radial-gradient(circle at 40% 35%, #60a5fa, #2563eb)',
  green: 'radial-gradient(circle at 40% 35%, #4ade80, #16a34a)',
  yellow: 'radial-gradient(circle at 40% 35%, #fbbf24, #d97706)',
  violet: 'radial-gradient(circle at 40% 35%, #a78bfa, #7c3aed)',
};

/** The i-th colour in the cycle, for lists that alternate pins. */
export const pinAt = i => PIN_ORDER[((i % PIN_ORDER.length) + PIN_ORDER.length) % PIN_ORDER.length];
