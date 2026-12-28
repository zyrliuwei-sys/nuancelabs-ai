import { tDynamic } from '@/core/i18n/dynamic';
import { envConfigs } from '@/config';
import { effectImage } from '@/config/effects';
import { publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';

// Route heads load with the router. Keep the studio and gallery components
// in their lazy route chunks so visiting the homepage doesn't load the editor.
/** Which texts the page reads: `<kind>.<id>.*` in messages/en.json. */
export type ToolPageKind = 'effects' | 'tools' | 'model_pages';

/** Title, description and address for a tool page's head. */
export function toolPageHead(kind: ToolPageKind, id: string, path: string) {
  const title = `${tDynamic(`${kind}.${id}.title`)} | ${envConfigs.app_name}`;
  const text = tDynamic(`${kind}.${id}.description`);
  const description = text.includes(envConfigs.app_name)
    ? text
    : m['tool_page.meta_description']({ description: text });
  return publicPageHead(path, title, description, {
    image: kind === 'effects' ? effectImage(id) : undefined,
  });
}
