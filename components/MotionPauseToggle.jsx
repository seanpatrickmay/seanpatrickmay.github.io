import { Pause, Play } from 'lucide-react';
import { useMotionPause } from '@/hooks/useMotionPause';

export default function MotionPauseToggle({ compact = false }) {
  const { mounted, paused, togglePaused } = useMotionPause();
  const label = paused ? 'Resume animations' : 'Pause animations';
  const Icon = paused ? Play : Pause;

  return (
    <button
      type="button"
      onClick={togglePaused}
      aria-pressed={mounted ? paused : false}
      aria-label={label}
      title={label}
      className={[
        'pill-outline py-0',
        compact ? 'h-9 w-9 justify-center px-0' : 'h-9 px-3',
      ].join(' ')}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {!compact && <span>{paused ? 'Resume motion' : 'Pause motion'}</span>}
    </button>
  );
}
