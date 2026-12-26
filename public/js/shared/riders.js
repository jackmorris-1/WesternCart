// The eight riders. `look` everywhere in the game is an index into this list.
export const RIDERS = [
  { name: 'Ruby Calhoun', color: '#e5382e', shirt: '#b3201c', hat: '#3a1f16', coat: '#8a4a22', mane: '#1d120d', skin: '#e0a67e', hair: '#5b2412' },
  { name: 'Dusty Marlow', color: '#ffb81f', shirt: '#d98a10', hat: '#e8d3a6', coat: '#d9a45a', mane: '#f3e4c2', skin: '#c98a5e', hair: '#2b1a12' },
  { name: 'Jade Whitlock', color: '#17b890', shirt: '#0f7f68', hat: '#1f2a26', coat: '#20191a', mane: '#0c0a0b', skin: '#8d5a3b', hair: '#120c0a' },
  { name: 'Blue Harlan', color: '#2f8cff', shirt: '#1d5fc4', hat: '#5a4632', coat: '#9aa1a8', mane: '#40464d', skin: '#f0c19c', hair: '#c98b3a' },
  { name: 'Violet Reyes', color: '#a55bff', shirt: '#6f34c0', hat: '#2a1836', coat: '#5a2f1c', mane: '#120b08', skin: '#b97a50', hair: '#1a0f0c' },
  { name: 'Ghost Tanner', color: '#eef2f5', shirt: '#c4ccd4', hat: '#8d959c', coat: '#f1ece2', mane: '#cfc6b6', skin: '#ddb08c', hair: '#e8e2d6' },
  { name: 'Rosie Teague', color: '#ff6fae', shirt: '#cf3f82', hat: '#f6e3d2', coat: '#c0713a', mane: '#efd9b0', skin: '#f2c6a6', hair: '#a8401d' },
  { name: 'Cactus Jack', color: '#8bd435', shirt: '#5a9418', hat: '#6b4a22', coat: '#6e4a2e', mane: '#2a1a10', skin: '#a56b42', hair: '#33200f' },
];
// What each rider hits with when they kick a rival. Looks only: reach, timing and force are the same for all eight. Same order as RIDERS.
export const ARMS = [
  { id: 'boot', name: 'Big Boot', did: 'Booted' }, { id: 'hammer', name: 'Sledgehammer', did: 'Hammered' }, { id: 'sword', name: 'Long Sword', did: 'Sliced' }, { id: 'gun', name: 'Hand Cannon', did: 'Blasted' },
  { id: 'guitar', name: 'Electric Guitar', did: 'Shredded' }, { id: 'scythe', name: 'Ghost Scythe', did: 'Reaped' }, { id: 'pan', name: 'Frying Pan', did: 'Panned' }, { id: 'cactus', name: 'Whole Cactus', did: 'Spiked' },
];
