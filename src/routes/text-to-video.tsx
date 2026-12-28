import { createFileRoute } from '@tanstack/react-router';

import { toolPageHead } from '@/lib/tool-page-head';
import { ToolPage } from '@/blocks/tool-page';

export const Route = createFileRoute('/text-to-video')({
  head: () => toolPageHead('tools', 'text-to-video', '/text-to-video'),
  component: () => (
    <ToolPage
      kind="tools"
      id="text-to-video"
      preset={{ tab: 'text-to-video' }}
    />
  ),
});
