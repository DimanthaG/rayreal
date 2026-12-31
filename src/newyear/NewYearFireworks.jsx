import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { Volume2, VolumeX } from 'lucide-react';
import { createFireworks } from './fireworks';
import { createSound } from './sound';

const KEY = 'ny-sound';
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];

function wantsSound() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Fireworks with sound over the public pages. Clicks pass through; the page itself is not changed. */
export default function NewYearFireworks() {
  const canvas = useRef(null);
  const button = useRef(null);
  const sound = useRef(null);
  const [audible, setAudible] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const s = createSound(setAudible);
    sound.current = s;
    s?.set(wantsSound());
    // People who turned animations off on their device get a sparser show. ?fireworks=full previews the normal one.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches && !window.location.search.includes('fireworks=full');
    const show = createFireworks(canvas.current, { calm, sound: s });
    show.play();

    // Sound starts by itself where the browser allows it, otherwise on the first tap, click or key.
    const unlock = (e) => {
      if (!button.current?.contains(e.target) && wantsSound() && !s?.audible()) s?.unlock();
    };
    const onVisibility = () => (document.hidden ? s?.pause() : s?.unlock());
    if (wantsSound()) s?.unlock();
    GESTURES.forEach((g) => window.addEventListener(g, unlock, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      GESTURES.forEach((g) => window.removeEventListener(g, unlock));
      document.removeEventListener('visibilitychange', onVisibility);
      show.destroy();
      s?.destroy();
    };
  }, []);

  const toggle = () => {
    const on = !audible;
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      /* storage blocked */
    }
    if (on) sound.current?.unlock();
    sound.current?.set(on);
  };

  const label = audible ? 'Mute fireworks' : 'Turn on fireworks sound';
  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 h-full w-full" />
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-label={label}
        title={label}
        className={clsx(
          'fixed left-4 z-30 grid h-10 w-10 place-items-center rounded-full bg-white text-navy shadow-lift ring-1 ring-line transition hover:bg-ice',
          pathname.startsWith('/property/') ? 'bottom-24 lg:bottom-4' : 'bottom-4',
        )}
      >
        {audible ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </button>
    </>
  );
}
