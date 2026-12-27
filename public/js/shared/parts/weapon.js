// What you can change about the weapon. See the top of ../builds.js for how a part works.
import { ARM } from '../riders.js';
export const WEAPON = [
  { id: 'arm', name: 'Weapon', step: 'Weapon', kind: 'pick', options: [{ id: 'own', name: 'Original' }, ...Object.entries(ARM).map(([id, [name, did]]) => ({ id, name, arm: { id, name, did } }))] },
];
