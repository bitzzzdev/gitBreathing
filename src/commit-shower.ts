import { IDS, STYLES, type StyleId } from './styles';

export const SHOWER_COLS = 76;
export const SHOWER_ROWS = 24;
const TAU = Math.PI * 2;

type Theme = {
  wake: string;
  spray: string;
  rise: number;
  amplitude: number;
  turns: number;
  head: readonly string[];
};

const dragon = [
  '     /\\    /\\',
  '  __/  \\__/ /',
  ' /  /^^\\   \\___',
  '/==/    \\  o  _`>',
  ' \\__   /  _.-/',
  '   /==/\\_/ V',
  ' _/  /    \\__~',
];

const serpent = [
  '     ____',
  '  __/ o  \\__',
  ' /  ___   __>',
  '/==/   \\__/--<',
];

const THEMES: Record<StyleId, Theme> = {
  sun:     { wake: ' .:+*#', spray: '+*', rise: 9, amplitude: 6, turns: 1, head: ["   \\ | /", " -- (O) --", "   / | \\"] },
  moon:    { wake: ' .:())', spray: '()', rise: 2, amplitude: 8, turns: 1, head: ["   _.-'", " .'  _", "(   (", " '._ `-."] },
  water:   { wake: ' .:~=#', spray: '.o*', rise: 9, amplitude: 5, turns: 1.1, head: dragon },
  flame:   { wake: ' .:^/#', spray: "'^*", rise: 12, amplitude: 4, turns: 1.6, head: dragon },
  thunder: { wake: ' .:/#=', spray: '+/!', rise: 5, amplitude: 4, turns: 2.3, head: dragon },
  wind:    { wake: ' .:~//', spray: '~-/', rise: 7, amplitude: 7, turns: 1.55, head: ["      __", "  _.-'  `~", "<___..--'", "   `---~"] },
  stone:   { wake: ' .:+#%', spray: '#+.', rise: 1, amplitude: 3, turns: 1.6, head: ["    /\\_", " __/## \\", "/ ## /##>", "\\___/--'"] },
  insect:  { wake: ' .:*+>', spray: '.:*', rise: 12, amplitude: 3, turns: 2.4, head: [" .--. .--.", "(    V    )", " '-./|\\.-'", "   ' | '"] },
  serpent: { wake: ' .:~Ss', spray: '.~s', rise: 3, amplitude: 5, turns: 1.8, head: serpent },
  flower:  { wake: ' .:o*@', spray: 'o*.', rise: 7, amplitude: 4, turns: 1.45, head: ["    .-.", " .-( o )-.", "( o (*) o )", " `-( o )-'", "    `-'"] },
  love:    { wake: ' .:~@=', spray: '<3~', rise: 7, amplitude: 7, turns: 1.2, head: ["  .--. .--.", " /    V    \\", " \\         /", "  \\   __.-'", "   \\_/'"] },
  sound:   { wake: ' .:)=!', spray: ')!*', rise: 2, amplitude: 5, turns: 2, head: [")  )    )", ")   )     )", ")    )     )", ")   )     )", ")  )    )"] },
  beast:   { wake: ' .://X', spray: '/X!', rise: 8, amplitude: 5, turns: 2.6, head: ["      /  /  /", "    _/ _/ _/", "  _/ _/ _/", " /  /  /"] },
  mist:    { wake: ' ..:~-', spray: ' .:', rise: 3, amplitude: 3, turns: 1.3, head: ["    ...---", " ..::---....", "---...  --"] },
};

export type ShowerOptions = {
  styles: StyleId[];
  power: number;
  seed: string;
  styleWeights?: Partial<Record<StyleId, number>>;
  styleColors?: Partial<Record<StyleId, string[]>>;
};

export function showerPalette(options: ShowerOptions) {
  return IDS.flatMap((id) => STYLES[id].colors.map((fallback, index) => {
    const color = options.styleColors?.[id]?.[index] ?? fallback;
    if (/^#[\da-f]{3}$/i.test(color)) return '#' + [...color.slice(1)].map((digit) => digit + digit).join('');
    return /^#[\da-f]{6}$/i.test(color) ? color : fallback;
  }));
}

function hash(text: string) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

function random(seed: number, index: number) {
  let value = Math.imul(seed ^ Math.imul(index + 1, 0x9e3779b1), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

export function createCommitShower(options: ShowerOptions) {
  const seed = hash(options.seed);
  const enabled = options.styles.filter((id) => (options.styleWeights?.[id] ?? 1) > 0);
  return (progress: number, colors = new Uint8Array(SHOWER_COLS * SHOWER_ROWS)) => {
    const cycle = progress - Math.floor(progress);
    const position = cycle * Math.max(1, enabled.length);
    const id = enabled[Math.floor(position)];
    const time = position % 1;
    const phase = time * TAU;
    const cells = Array.from({ length: SHOWER_ROWS }, () => Array<string>(SHOWER_COLS).fill(' '));
    colors.fill(0);
    const color = Math.max(0, IDS.indexOf(id)) * 3;
    const power = Math.min(1, Math.max(0, options.power * (options.styleWeights?.[id] ?? 1)));
    const plot = (x: number, y: number, glyph: string, shade: number) => {
      const col = Math.round(x), row = Math.round(y);
      if (col < 0 || col >= SHOWER_COLS || row < 0 || row >= SHOWER_ROWS || glyph === ' ') return;
      cells[row][col] = glyph;
      colors[row * SHOWER_COLS + col] = color + shade;
    };
    if (id) {
      const theme = THEMES[id];
      const headX = 53 + 4 * Math.sin(phase);
      const headY = 15 - theme.rise * 0.58 + 2 * Math.cos(phase);
      const wakeY = (t: number) => {
        const wave = Math.sin(t * TAU * theme.turns - phase);
        const bend = id === 'thunder' ? Math.asin(wave) / (Math.PI / 2) : wave;
        return 18 + (headY - 18) * t + bend * Math.sin(Math.PI * t) * theme.amplitude;
      };

      // Each falling + is an activity particle. It turns into spray after reaching the wake.
      for (let i = 0; i < Math.round(80 * power); i++) {
        const t = random(seed, i * 4);
        const life = (time + random(seed, i * 4 + 1)) % 1;
        const x = 5 + t * (headX - 5);
        const y = wakeY(t);
        if (life < 0.66) {
          const fall = life / 0.66;
          plot(x, -4 + (y + 4) * fall, i % 4 === 0 ? '+' : '.', fall > 0.78 ? 1 : 0);
        } else {
          const burst = (life - 0.66) / 0.34;
          const drift = random(seed, i * 4 + 2) - 0.5;
          plot(x + burst * drift * 19, y - Math.sin(burst * Math.PI * 0.8) * (2 + Math.abs(drift) * 9),
            theme.spray[i % theme.spray.length], burst < 0.52 ? 2 : 0);
        }
      }

      // Several tapered bands give the wake a dark underside and a bright crest.
      for (let step = 0; step <= 190; step++) {
        const t = step / 190;
        const x = 4 + t * (headX - 4);
        const y = wakeY(t);
        const swell = Math.sin(Math.PI * t * 0.85);
        const width = swell * (1.4 + 2.1 * power);
        const flow = (t * 4 - time + 1) % 1;
        for (let dy = -Math.floor(width); dy <= Math.ceil(width); dy++) {
          const grain = random(seed, Math.round(x) * 29 + dy + 12);
          const crest = dy <= -Math.floor(width) && flow < 0.55;
          const size = Math.min(5, Math.floor((0.16 + t * 0.58 + grain * 0.25) * 6));
          if (grain * (1 - t) > 0.69) continue;
          plot(x, y + dy, crest ? theme.spray[1] : theme.wake[size], crest ? 2 : dy > 0 ? 0 : 1);
        }
      }

      theme.head.forEach((row, y) => {
        [...row].forEach((glyph, x) => plot(headX - 2 + x, headY - 4 + y, glyph, glyph === '=' ? 1 : 2));
      });
      if (theme.head !== dragon && theme.head !== serpent) {
        for (let i = 0; i < 16; i++) {
          const angle = (i / 16 + time) * TAU;
          const reach = 3 + (i % 3) * 2;
          plot(headX + Math.cos(angle) * reach, headY + Math.sin(angle) * reach * 0.48,
            theme.spray[i % theme.spray.length], i % 3 === 0 ? 1 : 2);
        }
      }

      const label = STYLES[id].name.toUpperCase();
      [...label].forEach((glyph, i) => plot(4 + i, SHOWER_ROWS - 2, glyph, 2));
    }
    return cells.map((row) => row.join('')).join('\n');
  };
}
