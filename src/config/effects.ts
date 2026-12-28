import type { GenerationMode } from '@/config/generation-models';
import { sceneImage } from '@/config/showcase';

/** The four things the studio can make, in the order of its tabs. */
export const STUDIO_TABS = [
  'text-to-video',
  'image-to-video',
  'text-to-image',
  'image-to-image',
] as const satisfies readonly GenerationMode[];
export type StudioTab = (typeof STUDIO_TABS)[number];

export const isStudioTab = (value: unknown): value is StudioTab =>
  STUDIO_TABS.includes(value as StudioTab);

/** What the studio starts with on an effect, tool or model page. */
export interface StudioPreset {
  tab: StudioTab;
  aspectRatio?: string;
  duration?: number;
  model?: string;
  /** The effect follows a sound file. */
  audio?: boolean;
}

export const EFFECT_GROUPS = ['looks', 'camera', 'photos', 'stories'] as const;
export type EffectGroup = (typeof EFFECT_GROUPS)[number];

/**
 * Ready-made starting points: a studio tab, settings and a prompt that shows
 * what the effect needs. They run on the same models as everything else.
 * Texts: `effects.<id>.*` in messages/en.json. Pictures: public/imgs/effects, or a
 * scene.
 */
export interface Effect extends StudioPreset {
  id: string;
  group: EffectGroup;
}

export const EFFECTS: Effect[] = [
  { id: 'claymation', group: 'looks', tab: 'text-to-video' },
  { id: 'paper-cutout', group: 'looks', tab: 'text-to-video' },
  { id: 'pencil-sketch', group: 'looks', tab: 'image-to-video' },
  { id: 'pixel-art', group: 'looks', tab: 'text-to-video' },
  { id: 'ascii-video', group: 'looks', tab: 'text-to-video' },
  { id: '3d-zoom', group: 'camera', tab: 'image-to-video' },
  { id: 'camera-moves', group: 'camera', tab: 'image-to-video' },
  { id: 'time-lapse', group: 'camera', tab: 'text-to-video' },
  { id: '3d-motion-graphics', group: 'camera', tab: 'text-to-video' },
  { id: 'old-photo', group: 'photos', tab: 'image-to-video' },
  { id: 'talking-photo', group: 'photos', tab: 'image-to-video', audio: true },
  {
    id: 'dance-video',
    group: 'photos',
    tab: 'image-to-video',
    aspectRatio: '9:16',
  },
  {
    id: 'outfit-swap',
    group: 'photos',
    tab: 'image-to-image',
    aspectRatio: '3:4',
  },
  {
    id: 'wedding-portrait',
    group: 'photos',
    tab: 'image-to-image',
    aspectRatio: '4:5',
  },
  {
    id: 'short-film',
    group: 'stories',
    tab: 'text-to-video',
    model: 'kling-4-5-preview',
    duration: 15,
  },
  {
    id: 'product-video',
    group: 'stories',
    tab: 'image-to-video',
    aspectRatio: '1:1',
  },
  {
    id: 'vertical-hook',
    group: 'stories',
    tab: 'text-to-video',
    aspectRatio: '9:16',
  },
  { id: 'animated-explainer', group: 'stories', tab: 'text-to-video' },
  {
    id: 'music-visualizer',
    group: 'stories',
    tab: 'text-to-video',
    audio: true,
  },
  {
    id: 'contact-sheet',
    group: 'stories',
    tab: 'text-to-image',
    aspectRatio: '3:2',
  },
  {
    id: 'poster-design',
    group: 'stories',
    tab: 'text-to-image',
    aspectRatio: '2:3',
  },
];

export const getEffect = (id: string) =>
  EFFECTS.find((effect) => effect.id === id);
/** Effects shown with a frame from one of the site's clips. */
const EFFECT_SCENES: Record<string, string> = {
  '3d-zoom': 'lab',
  claymation: 'claybear',
  'pixel-art': 'arcade',
  'old-photo': 'oldphoto',
  'camera-moves': 'whale',
  'time-lapse': 'city',
  'talking-photo': 'speaker',
  'short-film': 'wanderer',
  'product-video': 'drive',
  'vertical-hook': 'skydragon',
  'poster-design': 'poster',
};
export const effectImage = (id: string) =>
  EFFECT_SCENES[id]
    ? sceneImage(EFFECT_SCENES[id])
    : `/imgs/effects/${id}.webp`;

/** Path of the page about one studio tab. */
export const TAB_PATHS: Record<StudioTab, string> = {
  'text-to-video': '/text-to-video',
  'image-to-video': '/image-to-video',
  'text-to-image': '/text-to-image',
  'image-to-image': '/image-editor',
};
