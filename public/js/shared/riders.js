// Everyone you can ride as. `look` everywhere in the game is an index into this list. Nine ride horses, seven ride something else.
// mount = body and animations (render/mounts.js). kit = weapon style (0-7) and the little flat portrait in the race list. Clothes, faces and patterns are in render/people.js. None of it changes how you ride.
export const RIDERS = [
  { name: 'Riot Ruby', color: '#e5382e', shirt: '#b3201c', hat: '#3a1f16', coat: '#8a4a22', mane: '#1d120d', skin: '#e0a67e', hair: '#5b2412' },
  { name: 'Midas Vane', color: '#ffb81f', shirt: '#d98a10', hat: '#e8d3a6', coat: '#d9a45a', mane: '#f3e4c2', skin: '#c98a5e', hair: '#2b1a12' },
  { name: 'Jinx Calloway', color: '#17b890', shirt: '#0f7f68', hat: '#1f2a26', coat: '#20191a', mane: '#0c0a0b', skin: '#8d5a3b', hair: '#120c0a' },
  { name: 'Boomer Blue', color: '#2f8cff', shirt: '#1d5fc4', hat: '#5a4632', coat: '#9aa1a8', mane: '#40464d', skin: '#f0c19c', hair: '#c98b3a' },
  { name: 'Reverb Reyes', color: '#a55bff', shirt: '#6f34c0', hat: '#2a1836', coat: '#5a2f1c', mane: '#120b08', skin: '#b97a50', hair: '#1a0f0c' },
  { name: 'Hush Mortimer', color: '#eef2f5', shirt: '#c4ccd4', hat: '#8d959c', coat: '#f1ece2', mane: '#cfc6b6', skin: '#ddb08c', hair: '#e8e2d6' },
  { name: 'Sizzle Rose', color: '#ff6fae', shirt: '#cf3f82', hat: '#f6e3d2', coat: '#c0713a', mane: '#efd9b0', skin: '#f2c6a6', hair: '#a8401d' },
  { name: 'Needles McGraw', color: '#8bd435', shirt: '#5a9418', hat: '#6b4a22', coat: '#6e4a2e', mane: '#2a1a10', skin: '#a56b42', hair: '#33200f' },
  { name: 'Brick Morrow', mount: 'bull', kit: 1, color: '#ff7a2b', shirt: '#b9460c', hat: '#2a1a12', coat: '#5c3524', mane: '#170e0b', skin: '#b97a50', hair: '#1a0f0c' },
  { name: 'Blizzard Belle', mount: 'reindeer', kit: 6, color: '#6fd6ff', shirt: '#2f8fc0', hat: '#f1f6fa', coat: '#8b7563', mane: '#f0e9de', skin: '#f2c6a6', hair: '#e8e2d6' },
  { name: 'Timber Grady', mount: 'moose', kit: 3, color: '#c9975a', shirt: '#8a5c28', hat: '#3a2716', coat: '#4a3226', mane: '#2a1b14', skin: '#c98a5e', hair: '#5b2412' },
  { name: 'Dagger Doe', mount: 'deer', kit: 2, color: '#ffa48c', shirt: '#cf6048', hat: '#5a3524', coat: '#bd7337', mane: '#7a4420', skin: '#e0a67e', hair: '#a8401d' },
  { name: 'Static Thorn', mount: 'elk', kit: 4, color: '#c9b63c', shirt: '#8a7a14', hat: '#33281a', coat: '#b98f5c', mane: '#4c2f1d', skin: '#a56b42', hair: '#2b1a12' },
  { name: 'Cliff Hanger', mount: 'goat', kit: 7, color: '#2fd8cf', shirt: '#0f8f88', hat: '#1d2b2a', coat: '#f0e9da', mane: '#d8cbb2', skin: '#ddb08c', hair: '#33200f' },
  { name: 'Fang Harlow', mount: 'wolf', kit: 5, color: '#b7a6ff', shirt: '#6f5fc4', hat: '#23202e', coat: '#7f889c', mane: '#363a4c', skin: '#c98a5e', hair: '#e8e2d6' },
  { name: 'Ransom Cole', kit: 3, night: 1, color: '#b5173f', shirt: '#6d0d27', hat: '#17121a', coat: '#1a151b', mane: '#e9dcc4', skin: '#6b4027', hair: '#120b0a' }, // night = a black horse, drawn in pale ink instead of dark
];
RIDERS.forEach((r, i) => { r.mount ??= 'horse'; r.kit ??= i; });
// What each rider hits with when they kick a rival. Looks only: reach, timing and force are the same for all eight. Same order as RIDERS.
export const ARMS = [
  { id: 'boot', name: 'Big Boot', did: 'Booted' }, { id: 'hammer', name: 'Sledgehammer', did: 'Hammered' }, { id: 'sword', name: 'Long Sword', did: 'Sliced' }, { id: 'gun', name: 'Hand Cannon', did: 'Blasted' },
  { id: 'guitar', name: 'Electric Guitar', did: 'Shredded' }, { id: 'scythe', name: 'Ghost Scythe', did: 'Reaped' }, { id: 'pan', name: 'Frying Pan', did: 'Panned' }, { id: 'cactus', name: 'Whole Cactus', did: 'Spiked' },
];
for (let i = ARMS.length; i < RIDERS.length; i++) ARMS.push(ARMS[RIDERS[i].kit]);
