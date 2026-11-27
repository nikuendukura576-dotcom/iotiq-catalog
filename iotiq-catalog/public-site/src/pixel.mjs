// Original pixel art for IOTIQ, drawn as crisp SVG rects from character grids.
const PAL = {
  k: '#15123B', o: '#F47B20', t: '#2BB3A6', p: '#5A3FA0', c: '#F2E7CB', y: '#F7C948',
  w: '#FFFFFF', g: '#C9A24A', r: '#D9433B', b: '#121218', s: '#8A8FA0', d: '#2E2A6B', l: '#7FE0D6',
};

// rows: array of strings; '.' = transparent. Run-length merges cells into wider rects.
export function svg(rows, { label = '', cls = '', size } = {}) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  let rects = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ch = row[x];
      let n = 1;
      while (row[x + n] === ch) n++;
      if (ch !== '.') rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${PAL[ch]}"/>`;
      x += n;
    }
  });
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"';
  const dims = size ? ` width="${size * w}" height="${size * h}"` : '';
  return `<svg class="px ${cls}" viewBox="0 0 ${w} ${h}"${dims} shape-rendering="crispEdges" ${a11y}>${rects}</svg>`;
}

const GLYPH = {
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  O: ['.###.', '#...#', '#.#.#', '#.#.#', '#...#', '#...#', '.###.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
};
export function logo() {
  const word = 'IOTIQ', rows = Array.from({ length: 9 }, () => '');
  rows[0] = '........t'; // signal dot and arc above the O, IOTIQ symbol style
  for (const [i, ch] of [...word].entries()) {
    const col = ch === 'O' ? 't' : 'c';
    for (let y = 0; y < 7; y++) rows[y + 2] += GLYPH[ch][y].replaceAll('#', col) + (i < 4 ? '.' : '');
  }
  rows[1] = '.......t.t';
  return svg(rows, { label: 'IOTIQ', cls: 'logo' });
}

export const SPRITES = {
  smiley: ['...kkkkkk...', '..kyyyyyyk..', '.kyyyyyyyyk.', 'kyyykyykyyyk', 'kyyykyykyyyk', 'kyyyyyyyyyyk', 'kykyyyyyykyk', 'kyykyyyykyyk', '.kyykkkkyyk.', '..kyyyyyyk..', '...kkkkkk...'],
  mascot: [
    '......oo......', '......kk......', '..kkkkkkkkkk..', '.kcccccccccck.', '.kckkkkkkkkck.', '.kckllkkllkck.', '.kckllkkllkck.',
    '.kckkkkkkkkck.', '.kccccoocccck.', '..kkkkkkkkkk..', '...kttttttk...', 'kk.kttccttk.kk', 'kc.kttttttk.ck', '...kttttttk...', '...kkk..kkk...', '...kok..kok...',
  ],
  sparkle: ['..y..', '..y..', 'yyyyy', '..y..', '..y..'],
  bulb: ['...kkkk...', '..kyyyyk..', '.kyyywyyk.', '.kyyyyyyk.', '.kyyyyyyk.', '..kyyyyk..', '...kyyk...', '...ksssk..', '...ksssk..', '....kk....'],
  sofa: ['..kkkkkkkk..', '.kppppppppk.', '.kppppppppk.', 'kkppppppppkk', 'kokkkkkkkkok', 'kooooooooook', 'kkkkkkkkkkkk', '.k........k.'],
  shield: ['kkkkkkkkkk', 'kttttttttk', 'ktttcctttk', 'kttccccttk', 'ktcccccctk', 'kttccccttk', '.ktttcttk.', '..kttttk..', '...kttk...', '....kk....'],
  knx: ['kkkkkkkkkkkk', 'kssssssssssk', 'kkkkkkkkkkkk', 'kcckcckcckck', 'ktckockctkck', 'kcckcckcckck', 'kcckcckcckck', 'kkkkkkkkkkkk', 'kssssssssssk', 'kkkkkkkkkkkk'],
  plug: ['..k..k..', '..k..k..', '.kkkkkk.', '.kcccck.', '.kcccck.', '..kcck..', '...kk...', '...kk...'],
  mic: ['..kkkk..', '.kttttk.', '.kttttk.', '.kttttk.', 'k.kttk.k', 'k......k', '.kk..kk.', '...kk...', '..kkkk..'],
  globe: ['..kkkk..', '.ktcttk.', 'kttcctck', 'kctttttk', 'ktttcctk', 'kttcttck', '.ktttck.', '..kkkk..'],
  plate: ['kkkkkkkk', 'kcccccck', 'kckkkkck', 'kcktlkck', 'kckkkkck', 'kcktlkck', 'kckkkkck', 'kcccccck', 'kkkkkkkk'],
  house: ['....kk....', '...kook...', '..koooook.', '.koooooook', 'kkkkkkkkkk', '.kcccccck.', '.kcckkcck.', '.kcckkcck.', '.kkkkkkkk.'],
  page: ['kkkkkk..', 'kcccckk.', 'kcccckck', 'kckkccck', 'kcccccck', 'kckkkkck', 'kcccccck', 'kckkkkck', 'kkkkkkkk'],
  box: ['..kkkkkk..', '.kppppppk.', 'kkkkkkkkkk', 'kppppppppk', 'kpppccpppk', 'kppppppppk', 'kkkkkkkkkk'],
  mail: ['kkkkkkkkkk', 'kkcccccckk', 'kckcccckck', 'kcckcckcck', 'kccckkccck', 'kcccccccck', 'kkkkkkkkkk'],
  phone: ['.kkkkk.', '.kccck.', '.ktttk.', '.ktttk.', '.ktttk.', '.kccck.', '.kkkkk.'],
  pin: ['..kkk..', '.kooook', 'kookook', 'koooook', '.kooook', '..kok..', '...k...'],
};

// The hero (rendered to PNG at build): an original pixel touch panel with a glowing scene key set.
export function heroRows() {
  const W = 44, H = 40, g = Array.from({ length: H }, () => Array(W).fill('.'));
  const fill = (x0, y0, w, h, ch) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) g[y][x] = ch; };
  // starburst (purple)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - 26, dy = y - 14, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (r < 13 + 5 * Math.cos(a * 8)) g[y][x] = 'p';
  }
  fill(8, 31, 30, 3, 'd'); // floor shadow
  fill(6, 6, 30, 26, 'k'); fill(7, 7, 28, 24, 'g'); fill(8, 8, 26, 22, 'b'); fill(8, 8, 26, 1, 's');
  const icons = [
    ['.lll.', 'lllll', 'lllll', '.lll.', '..l..'], // bulb
    ['l...l', '.lll.', '.lll.', '.lll.', 'l...l'], // fan
    ['lllll', 'l.l.l', 'l.l.l', 'l.l.l', 'l.l.l'], // curtain
    ['..l..', '.lll.', 'lllll', 'l.l.l', 'l.l.l'], // house
  ];
  icons.forEach((ic, i) => ic.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.') g[11 + (i >> 1) * 9 + y][12 + (i & 1) * 12 + x] = i === 3 ? 'o' : 'l';
  })));
  fill(19, 27, 4, 1, 't'); // status bar
  return g.map((r) => r.join(''));
}

// A tiny pixel room (rendered to PNG at build) used as the instant, no-WebGL before/after and tour picture.
const ROOM = {
  living: { wall: 'c', floor: 'g', furniture: [[6, 26, 18, 6, 'p'], [6, 23, 18, 3, 'p'], [44, 22, 2, 10, 's'], [42, 20, 6, 2, 'y']] },
  bedroom: { wall: 'c', floor: 'g', furniture: [[8, 25, 26, 7, 'w'], [8, 22, 5, 3, 'p'], [40, 26, 8, 6, 's']] },
  entrance: { wall: 'c', floor: 's', furniture: [[24, 9, 14, 23, 'o'], [34, 20, 2, 2, 'y'], [22, 32, 18, 2, 'p']] },
  outdoor: { wall: 'l', floor: 's', furniture: [[18, 18, 34, 14, 'g'], [18, 18, 34, 1, 'k'], [10, 10, 4, 22, 's']] },
  utility: { wall: 'c', floor: 's', furniture: [[34, 10, 14, 22, 'w'], [8, 8, 12, 16, 's']] },
};
export const SPOTS = {
  wall: [32, 14], ceiling: [30, 3], window: [44, 8], door: [30, 18], table: [30, 26],
  panel: [14, 14], tank: [40, 12], gate: [34, 22], corner: [56, 6],
};
export function roomRows(room, mode) {
  const W = 64, H = 40, def = ROOM[room] || ROOM.living, g = Array.from({ length: H }, () => Array(W).fill(def.wall));
  const fill = (x0, y0, w, h, ch) => { for (let y = y0; y < Math.min(H, y0 + h); y++) for (let x = x0; x < Math.min(W, x0 + w); x++) g[y][x] = ch; };
  const dim = { c: 's', w: 's', y: 's', o: 'd', p: 'd', g: 'd', l: 'p', s: 'd' };
  fill(0, 32, W, 8, def.floor);
  if (room !== 'outdoor') fill(40, 6, 16, 12, 'k'), fill(41, 7, 14, 10, 'l'), fill(47, 7, 2, 10, 'k');
  for (const f of def.furniture) fill(...f);
  if (mode === 'before') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y][x] = dim[g[y][x]] || g[y][x];
  return g.map((r) => r.join(''));
}

// RGBA buffer for sharp: larger art ships as tiny PNGs scaled up with image-rendering: pixelated.
export function rgba(rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), buf = Buffer.alloc(w * h * 4);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const hex = PAL[ch], i = (y * w + x) * 4;
    buf[i] = parseInt(hex.slice(1, 3), 16); buf[i + 1] = parseInt(hex.slice(3, 5), 16); buf[i + 2] = parseInt(hex.slice(5, 7), 16); buf[i + 3] = 255;
  }));
  return { buf, w, h };
}
