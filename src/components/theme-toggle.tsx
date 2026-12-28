import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

import { useAppearance } from '@/hooks/use-appearance';
import { Button } from '@/components/ui/button';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // The admin fixed light/dark for everyone.
  const { colorModeForced } = useAppearance();
  if (colorModeForced) return null;

  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-10"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      <Sun className="size-4 [html.dark_&]:hidden" />
      <Moon className="hidden size-4 [html.dark_&]:block" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}
