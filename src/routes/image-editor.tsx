import { createFileRoute } from '@tanstack/react-router';

import { toolPageHead } from '@/lib/tool-page-head';
import { ToolPage } from '@/blocks/tool-page';

export const Route = createFileRoute('/image-editor')({
  head: () => toolPageHead('tools', 'image-to-image', '/image-editor'),
  component: () => (
    <ToolPage
      kind="tools"
      id="image-to-image"
      preset={{ tab: 'image-to-image' }}
    />
  ),
});
