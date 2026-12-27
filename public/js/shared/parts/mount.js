// What you can change about the animal. See the top of ../builds.js for how a part works.
export const MOUNT = [
  { id: 'animal', name: 'Animal', step: 'Animal', kind: 'pick', options: [{ id: 'own', name: 'Original' }, ...[['horse', 'Horse'], ['deer', 'Deer'], ['reindeer', 'Reindeer'], ['elk', 'Elk'], ['moose', 'Moose'], ['bull', 'Bull'], ['goat', 'Goat'], ['wolf', 'Wolf']].map(([id, name]) => ({ id, name, rider: { mount: id } }))] },
];
