// What you can change about the rider's face, hat, coat and cloak. See the top of ../builds.js for how a part works.
import { colours } from './palette.js';
export const RIDER = [
  { id: 'colour', name: 'Main colour', step: 'Colours', kind: 'colour', shot: 'body', options: colours((c) => ({ rider: { color: c } })) },
];
