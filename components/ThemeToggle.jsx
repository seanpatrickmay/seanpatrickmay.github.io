import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';

// The label says what pressing it does, so a screen reader hears the current
// state too ("Switch to light mode" means it is dark now).
export default function ThemeToggle() {
  const { mounted, dark, toggle } = useTheme();
  if (!mounted) return null;
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="pill-outline h-9 px-3 py-0">
      {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
    </button>
  );
}
