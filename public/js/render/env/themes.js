export const THEMES = {
  hell: { // punk rodeo poster: blood red, acid yellow, bone and ink
    top: '#1a0716', mid: '#a3121c', horizon: '#ffb514', sunColor: '#fff3a0', cloud: '#5a0c1a', cloudLit: '#ff6a1c', sunDir: [0.45, 0.24, 0.86], sunSize: 0.1, sun2: [-0.18, 0.36, 0.9], cloudAmt: 0.5, cloudStretch: [0.5, 2.2],
    fog: ['#e2501c', 130, 1100], light: ['#ffe2a0', 3.9], hemi: ['#ff9a6a', '#7a2a3a', 2.1], exposure: 1.08, night: false,
    ground: '#8e2a22', ground2: '#b23c22', road: '#f3cf86', road2: '#dba557', scrub: '#5a1a22', strata: ['#7a1a20', '#c8381e', '#4e1220', '#e8741c', '#92221e', '#f5b02a'],
    sage: ['#a8b820', '#7f9418', '#c8d838'], grass: ['#d8c820', '#b0a018', '#f0e040'], cactus: ['#7fae1c', '#5c8a14'], rock: ['#5a1620', '#7a2020', '#3e0e1a'], stone: '#f3e2b8', wood: ['#4a1c1a', '#6a2a1e', '#341014'], paint: '#f3e2b8', accent: '#d3201c', dust: '#f0b060', dust2: '#b05a30', cactusRate: 1, tree: 0.6, amp: 8,
  },
  wild: { // teal sky over red rock, then green, then white
    top: '#0a3f7a', mid: '#17a3b0', horizon: '#ffd98a', sunColor: '#fff6c8', cloud: '#3f8fb0', cloudLit: '#fff0d0', sunDir: [0.5, 0.42, 0.75], sunSize: 0.06, cloudAmt: 0.5, cloudStretch: [0.6, 1.8],
    fog: ['#a8dcd4', 150, 1250], light: ['#fff0c8', 3.9], hemi: ['#a8e4ff', '#a8683a', 1.9], exposure: 1.02, night: false,
    ground: '#c8552a', ground2: '#e07a34', road: '#f6d08a', road2: '#e0a052', scrub: '#8a3426', strata: ['#a83a24', '#e2662c', '#7a2430', '#f29a3e', '#c44a2a', '#f8c868'],
    sage: ['#7fae3a', '#5c9440', '#b0c848'], grass: ['#f0c838', '#c8b02a', '#f8e070'], cactus: ['#3f9a4a', '#2c7a44'], rock: ['#8a3a2a', '#b0502e', '#6a2a2c'], stone: '#fff2d0', wood: ['#7a3f22', '#9a5a2c', '#58291a'], paint: '#fff2d0', accent: '#e0342a', dust: '#f0c890', dust2: '#b06a3a', cactusRate: 1, tree: 0.2, amp: 7,
    green: { ground: '#2f7a34', ground2: '#5fa032', scrub: '#1f5a3c', road: '#c8a45c', road2: '#8a6236' }, snow: { ground: '#eef4ff', ground2: '#cfe2fb', scrub: '#8ea8dc', road: '#e4eefc', road2: '#b8cdee' },
  },
  sunset: {
    top: '#2a2f78', mid: '#e2565a', horizon: '#ffb65e', sunColor: '#fff0b8', cloud: '#ff8a5c', cloudLit: '#ffd9a0', sunDir: [0.42, 0.27, 0.86], sunSize: 0.052, cloudAmt: 0.52, cloudStretch: [0.55, 1.7],
    fog: ['#f3975f', 90, 1000], light: ['#ffcf9a', 3.7], hemi: ['#ffd0c4', '#e39a72', 2.5], exposure: 1.12, night: false,
    ground: '#cf7d4b', ground2: '#dd9a62', road: '#f0c48c', road2: '#d9a06a', scrub: '#b0603a', strata: ['#b5523a', '#d67c52', '#a04432', '#e8a274', '#c26443', '#f2bd8c'],
    sage: ['#8c8a4c', '#a59a56', '#6f7a48'], grass: ['#e8b85a', '#d59a44', '#f3cf7c'], cactus: ['#4c8048', '#3c6c40'], rock: ['#b0512f', '#c86b40', '#94402a'], stone: '#ffe9c9', wood: ['#7a4527', '#94572f', '#633620'], paint: '#fff0d6', accent: '#e4312b', dust: '#eaa66c', dust2: '#c0703f', cactusRate: 1, tree: 0.12, amp: 5,
  },
  noon: {
    top: '#0a55bd', mid: '#3f9de6', horizon: '#d5eef0', sunColor: '#ffffff', cloud: '#c9deea', cloudLit: '#ffffff', sunDir: [0.42, 0.86, 0.3], sunSize: 0.03, cloudAmt: 0.42, cloudStretch: [1, 1],
    fog: ['#cfe3dd', 150, 1150], light: ['#fff3da', 4.1], hemi: ['#a9d4f5', '#d9b27c', 1.55], exposure: 0.92, night: false,
    ground: '#e0ad68', ground2: '#ecca8c', road: '#fbdc9f', road2: '#e2b270', scrub: '#b98a4a', strata: ['#c97a48', '#e9b67c', '#f3d9a4', '#d2905a', '#f0c78c', '#f8e3b6'],
    sage: ['#8fa878', '#7b9a6c', '#a7b584'], grass: ['#e6cd72', '#cdb65a', '#f0dd94'], cactus: ['#3f8f5a', '#2f7a4c'], rock: ['#e2bd86', '#cf9a62', '#b98053'], stone: '#ffffff', wood: ['#a8794c', '#8f6239', '#bd8f60'], paint: '#ffffff', accent: '#12a5a0', dust: '#f0d8a8', dust2: '#cfa368', cactusRate: 0.8, tree: 0.1, amp: 6,
  },
  night: {
    top: '#040924', mid: '#12275e', horizon: '#3c6aa8', sunColor: '#f4f8ff', cloud: '#22386e', cloudLit: '#7d9fd8', sunDir: [-0.36, 0.34, 0.87], sunSize: 0.062, cloudAmt: 0.5, cloudStretch: [0.6, 1.5],
    fog: ['#274a85', 60, 760], light: ['#a9c6ff', 2.5], hemi: ['#5b82d6', '#3a3560', 1.65], exposure: 1.12, night: true,
    ground: '#6f7390', ground2: '#8388a2', road: '#c9bdb8', road2: '#a39aa4', scrub: '#4f5676', strata: ['#5d5a80', '#7a7499', '#494569', '#8b86a6', '#615c84', '#9a94b0'],
    sage: ['#5f7c84', '#4e6a78', '#73908e'], grass: ['#8f9aa2', '#74838f', '#a9b0b0'], cactus: ['#3e7066', '#2f5a58'], rock: ['#6d6b8c', '#5a587a', '#807da0'], stone: '#e9eeff', wood: ['#6b5a5c', '#57494f', '#7e6b68'], paint: '#dfe6ff', accent: '#ff8a2a', dust: '#8f97b8', dust2: '#5f678c', cactusRate: 0.35, tree: 0.75, amp: 5,
  },
};
