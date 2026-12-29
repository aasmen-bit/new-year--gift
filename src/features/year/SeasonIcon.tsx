import type { Season } from '../../content/types';

const PETALS = [0, 72, 144, 216, 288];

export function SeasonIcon({ season }: { season: Season }) {
  return (
    <svg viewBox="-12 -12 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {season === 'winter' && [0, 60, 120].map((a) => <path key={a} d="M0-10V10M-3-8 0-5 3-8M-3 8 0 5 3 8" transform={`rotate(${a})`} />)}
      {season === 'spring' && (
        <>
          {PETALS.map((a) => <ellipse key={a} cx="0" cy="-6" rx="3.4" ry="4.8" transform={`rotate(${a})`} />)}
          <circle r="2" fill="currentColor" />
        </>
      )}
      {season === 'summer' && (
        <>
          <circle r="4.5" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M0-8v-2.5" transform={`rotate(${a})`} />)}
        </>
      )}
      {season === 'autumn' && <path d="M0-10C7-6 9 1 0 7C-9 1-7-6 0-10ZM0-4V11M0 2 4-2M0 4-4 0" />}
    </svg>
  );
}
