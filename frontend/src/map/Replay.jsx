import { useCallback, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { reducedMotion } from './motion.js';
import { StageFooter } from './Stage.jsx';

gsap.registerPlugin(useGSAP);

/**
 * Steps through a result of `total` steps. Plays once when `run` changes; for
 * people who prefer less motion it opens on the last step instead.
 */
export function useReplay(run, total) {
  const [state, setState] = useState({ run: null, step: 0, playing: false });
  const tween = useRef(null);
  const pace = Math.min(0.5, Math.max(0.16, 7 / total));

  if (state.run !== run) {
    const still = !run || reducedMotion();
    setState({ run, step: still ? total : 0, playing: !still });
  }

  useGSAP(
    () => {
      if (!run) return;
      const head = { step: 0 };
      tween.current = gsap.to(head, {
        step: total,
        duration: total * pace,
        ease: 'none',
        paused: true,
        onUpdate: () => {
          const step = Math.floor(head.step + 1e-6);
          setState((now) => (now.step === step ? now : { ...now, step }));
        },
        onComplete: () => setState((now) => ({ ...now, step: total, playing: false })),
      });
      if (reducedMotion()) tween.current.progress(1, true);
      else tween.current.play();
    },
    { dependencies: [run, total, pace], revertOnUpdate: true },
  );

  const seek = useCallback(
    (step) => {
      tween.current?.pause(step * pace);
      setState((now) => ({ ...now, step, playing: false }));
    },
    [pace],
  );
  const { playing } = state;
  const done = state.step >= total;
  const toggle = () => {
    if (playing) tween.current.pause();
    else if (done) tween.current.restart();
    else tween.current.play();
    setState((now) => ({ ...now, step: done ? 0 : now.step, playing: !playing }));
  };
  return { step: Math.min(state.step, total), total, playing, done, seek, toggle };
}

/** Play button and scrubber along the bottom of the map. */
export function ReplayBar({ replay, caption, label }) {
  const { step, total, playing, done, seek, toggle } = replay;
  const action = playing ? 'Pause' : done ? 'Replay' : 'Play';
  return (
    <StageFooter>
      <div className="replay" role="group" aria-label={label}>
        <button type="button" onClick={toggle} aria-label={action}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            {playing && <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
            {!playing && !done && <path d="M8 5v14l11-7z" />}
            {!playing && done && <path d="M12 5V1.5L6.5 6 12 10.5V7a5.5 5.5 0 1 1-5.5 5.5h-2A7.5 7.5 0 1 0 12 5z" />}
          </svg>
        </button>
        <div>
          <p>{caption}</p>
          <input
            type="range"
            min={0}
            max={total}
            value={step}
            style={{ '--done': `${(step / total) * 100}%` }}
            aria-label="Step"
            aria-valuetext={`Step ${step} of ${total}. ${caption}`}
            onChange={(event) => seek(Number(event.target.value))}
          />
        </div>
      </div>
    </StageFooter>
  );
}
