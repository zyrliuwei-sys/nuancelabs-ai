/** The six lights of the brand scene, in order. Names: `landing.light.<id>`. */
export const LIGHTS = [
  { id: 'first_light', image: '/imgs/light/first-light.webp' },
  { id: 'sunrise', image: '/imgs/light/sunrise.webp' },
  { id: 'noon', image: '/imgs/light/noon.webp' },
  { id: 'golden_hour', image: '/imgs/light/golden-hour.webp' },
  { id: 'dusk', image: '/imgs/light/dusk.webp' },
  { id: 'night', image: '/imgs/light/night.webp' },
] as const;

/** Tonal scale, light to dark. Tokens `--tone-1` to `--tone-6` in globals.css. */
export const TONES = [
  { token: '--tone-1', hex: '#e8f2f5' },
  { token: '--tone-2', hex: '#bcd4dc' },
  { token: '--tone-3', hex: '#7fa5b2' },
  { token: '--tone-4', hex: '#4f7f90' },
  { token: '--tone-5', hex: '#2b5767' },
  { token: '--tone-6', hex: '#0f2f3d' },
] as const;
