/**
 * The prompt gallery. Titles and prompts: `prompts.<id>.title` / `.prompt` in
 * messages/en.json. Words in [brackets] are for the reader to replace.
 */
export const PROMPT_CATEGORIES = [
  'creator',
  'product',
  'tryon',
  'commercial',
  'launch',
  'tutorial',
  'problem',
  'unboxing',
  'scenes',
] as const;
export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];

export interface GalleryPrompt {
  id: string;
  category: PromptCategory;
  aspectRatio: '16:9' | '9:16' | '1:1';
  duration: 5 | 10 | 15;
}

const list = (
  category: PromptCategory,
  rows: [GalleryPrompt['aspectRatio'], GalleryPrompt['duration']][]
): GalleryPrompt[] =>
  rows.map(([aspectRatio, duration], index) => ({
    id: `${category}_${index + 1}`,
    category,
    aspectRatio,
    duration,
  }));

export const GALLERY_PROMPTS: GalleryPrompt[] = [
  ...list('creator', [
    ['9:16', 10],
    ['9:16', 10],
    ['9:16', 15],
    ['9:16', 5],
    ['9:16', 10],
  ]),
  ...list('product', [
    ['1:1', 5],
    ['16:9', 5],
    ['1:1', 5],
    ['9:16', 5],
    ['16:9', 10],
  ]),
  ...list('tryon', [
    ['9:16', 10],
    ['9:16', 5],
    ['9:16', 5],
    ['9:16', 10],
  ]),
  ...list('commercial', [
    ['16:9', 15],
    ['16:9', 15],
    ['16:9', 10],
    ['16:9', 15],
  ]),
  ...list('launch', [
    ['16:9', 10],
    ['1:1', 5],
    ['16:9', 10],
    ['9:16', 10],
  ]),
  ...list('tutorial', [
    ['9:16', 15],
    ['16:9', 10],
    ['9:16', 10],
    ['16:9', 10],
  ]),
  ...list('problem', [
    ['9:16', 10],
    ['9:16', 15],
    ['16:9', 10],
    ['9:16', 10],
  ]),
  ...list('unboxing', [
    ['9:16', 10],
    ['1:1', 5],
    ['9:16', 15],
    ['16:9', 10],
  ]),
  ...list('scenes', [
    ['16:9', 5],
    ['16:9', 10],
    ['16:9', 5],
    ['16:9', 10],
    ['16:9', 5],
    ['16:9', 5],
  ]),
];
