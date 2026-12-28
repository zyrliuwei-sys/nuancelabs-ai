import type { MediaType } from '@/config/generation-models';

/**
 * Example prompts shown on the home page and in the empty studio. The stills
 * live in public/imgs/showcase. Texts: `showcase.<id>.title` / `.prompt`.
 */
export interface ShowcaseItem {
  id: string;
  type: MediaType;
  aspectRatio: '16:9' | '9:16' | '4:3' | '3:4';
}

export const SHOWCASE: ShowcaseItem[] = [
  { id: 'lanterns', type: 'video', aspectRatio: '16:9' },
  { id: 'balloons', type: 'video', aspectRatio: '16:9' },
  { id: 'boat', type: 'video', aspectRatio: '16:9' },
  { id: 'cabin', type: 'video', aspectRatio: '16:9' },
  { id: 'dunes', type: 'video', aspectRatio: '16:9' },
  { id: 'bottle', type: 'video', aspectRatio: '16:9' },
  { id: 'vase', type: 'image', aspectRatio: '16:9' },
];

export const showcaseImage = (id: string) => `/imgs/showcase/${id}.webp`;
export const showcaseItem = (id: string) =>
  SHOWCASE.find((item) => item.id === id)!;
