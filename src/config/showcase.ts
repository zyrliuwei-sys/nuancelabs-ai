/**
 * Stills used across the site, in public/imgs/scenes. AI-generated: from Coverr
 * (coverr.co/license), the first frame of one of our own clips, or Media.io
 * demo material used with its permission (road, rooftop, visor, tunnel, and the
 * effects claymation, outfit-swap and vertical-hook). Alt text:
 * `landing.scenes.<id>` in messages/en.json.
 */
export const sceneImage = (id: string) => `/imgs/scenes/${id}.webp`;

/**
 * Scenes that also have a moving version, in public/clips/scenes. Each clip
 * starts on its still and loops without a cut.
 */
const SCENE_CLIPS = new Set([
  'dragon',
  'train',
  'astronaut',
  'whale',
  'ballroom',
  'drive',
  'rider',
  'street',
  'wanderer',
  'rooftop',
  'road',
  'tunnel',
]);
/** The clip of a still from `sceneImage` or `effectImage`, if it has one. */
export function clipOf(image: string) {
  const [, folder, id] = image.match(/^\/imgs\/(\w+)\/(.+)\.webp$/) ?? [];
  // The poster is the one effect that is a print.
  if (folder === 'effects' && id !== 'poster-design')
    return `/clips/effects/${id}.mp4`;
  return folder === 'scenes' && SCENE_CLIPS.has(id)
    ? `/clips/scenes/${id}.mp4`
    : undefined;
}

/**
 * The opening scenes, in the order of the strip: the light each one throws on
 * the page (pale enough for dark text) and where to crop it. Prompts:
 * `landing.scene_prompts.<id>`.
 */
export const INITIAL_SCENE_ID = 'train';
export const HERO_SCENES = [
  { id: 'ballroom', light: '#e8c48c', position: '50% 45%' },
  { id: 'whale', light: '#8fd6dc', position: '50% 45%' },
  { id: 'train', light: '#f0c48f', position: '50% 50%' },
  { id: 'tunnel', light: '#f2c48a', position: '60% 50%' },
  { id: 'astronaut', light: '#9cc4f2', position: '50% 40%' },
  { id: 'dragon', light: '#e8a290', position: '50% 35%' },
];
