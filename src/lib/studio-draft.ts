import type { MediaType } from '@/config/generation-models';

/**
 * The prompt a visitor typed before reaching the studio: from the home page,
 * from an example, or from the studio itself just before signing in. Kept in
 * this tab only, so prompts never end up in URLs or server logs.
 */
export interface StudioDraft {
  type: MediaType;
  prompt: string;
  model?: string;
  aspectRatio?: string;
  /** A finished image to animate. */
  source?: { preview: string; sourceTaskId: string };
}

const KEY = 'studio-draft';

export function saveStudioDraft(draft: StudioDraft): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Storage can be blocked. The studio then simply opens empty.
  }
}

/** Read the draft and clear it, so it is applied once. */
export function takeStudioDraft(): StudioDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const draft = raw ? JSON.parse(raw) : null;
    if (typeof draft?.prompt !== 'string') return null;
    return { ...draft, type: draft.type === 'image' ? 'image' : 'video' };
  } catch {
    return null;
  }
}
