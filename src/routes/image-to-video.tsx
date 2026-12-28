import { createFileRoute } from '@tanstack/react-router';

import { ToolPage, toolPageHead } from '@/blocks/tool-page';

export const Route = createFileRoute('/image-to-video')({
  head: () => toolPageHead('tools', 'image-to-video', '/image-to-video'),
  component: () => (
    <ToolPage
      kind="tools"
      id="image-to-video"
      preset={{ tab: 'image-to-video' }}
    />
  ),
});
