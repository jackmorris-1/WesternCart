// The split screen. Squares are numbered left to right, top to bottom, and each rider keeps theirs from race to race.
export function layout(n, wide = globalThis.innerWidth >= globalThis.innerHeight) {
  if (n <= 1) return { cells: [[0, 0, 1, 1]], spare: null };
  if (n === 2) return { cells: wide ? [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] : [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]], spare: null };
  const c = n <= 4 ? 2 : n <= 6 ? 3 : 4, cells = []; for (let i = 0; i < c * 2; i++) cells.push([(i % c) / c, i < c ? 0 : 0.5, 1 / c, 0.5]);
  return { cells: cells.slice(0, n), spare: n < c * 2 ? cells[n] : null };
}
export function squareName(k, n, wide = true) {
  if (n <= 1) return 'Whole screen'; if (n === 2) return wide ? ['Left side', 'Right side'][k] : ['Top half', 'Bottom half'][k];
  const c = n <= 4 ? 2 : n <= 6 ? 3 : 4, x = k % c; return `${k < c ? 'Top' : 'Bottom'} ${c === 2 ? ['left', 'right'][x] : c === 3 ? ['left', 'middle', 'right'][x] : ['far left', 'left', 'right', 'far right'][x]}`;
}
