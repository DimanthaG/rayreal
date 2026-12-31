/**
 * New Year fireworks. They switch themselves on and off by date; to end them early, change ENDS.
 * To remove them, delete src/newyear and its two imports and one line in App.jsx.
 */
const STARTS = Date.parse('2026-12-31T00:00:00+05:30');
const ENDS = Date.parse('2027-01-08T00:00:00+05:30');

const now = Date.now();
export const isNewYear = now >= STARTS && now < ENDS;
