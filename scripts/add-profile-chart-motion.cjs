const fs = require('node:fs');
const path = require('node:path');

const directory = process.argv[2] || 'profile-3d-contrib';
const cellPattern = /<g transform="translate\(([-\d.]+)\s+([-\d.]+)\)">([\s\S]*?)<\/g>/g;
const facePattern = /class="cont-(?:top|left|right)-p\d+-(\d+)"/g;

for (const name of ['day-animated.svg', 'night-animated.svg']) {
  const file = path.join(directory, name);
  const svg = fs.readFileSync(file, 'utf8');
  const viewBox = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/);

  if (!viewBox || !svg.includes('repeatCount="1"')) {
    throw new Error(file + ' does not look like the expected generated animated chart');
  }
  if (svg.includes('profile-contribution-wave')) {
    throw new Error(file + ' already has the contribution color wave');
  }

  const values = viewBox[1].trim().split(/\s+/).map(Number);
  const [, , width, height] = values;
  if (!values.every(Number.isFinite) || width < 1280 || height < 850) {
    throw new Error(file + ' has an unsupported viewBox: ' + viewBox[1]);
  }

  const cellMatches = [...svg.matchAll(cellPattern)].map((match) => {
    const levels = [...match[3].matchAll(facePattern)].map((face) => Number(face[1]));
    return levels.length === 3 && levels.every((level) => level === levels[0])
      ? { x: Number(match[1]) }
      : null;
  }).filter(Boolean);
  const minX = Math.min(...cellMatches.map((cell) => cell.x));
  const maxX = Math.max(...cellMatches.map((cell) => cell.x));
  let cells = 0;
  const marked = svg.replace(cellPattern, (group, xText, _yText, contents) => {
    const levels = [...contents.matchAll(facePattern)].map((face) => Number(face[1]));
    if (levels.length !== 3 || !levels.every((level) => level === levels[0])) return group;

    const x = Number(xText);
    if (levels[0] === 0) return group;

    const progress = (x - minX) / (maxX - minX);
    const delay = progress * 8 - 1.6;
    cells += 1;
    return group.replace(
      /^<g /,
      '<g class="profile-contribution-wave" style="animation-delay:' + delay.toFixed(3) + 's" '
    );
  });

  if (cells < 100 || maxX - minX < 1000) {
    throw new Error(file + ' has an unexpected contribution grid: ' + cells + ' colored cells');
  }

  const waveStyle = [
    '    @media (prefers-reduced-motion: no-preference) {',
    '      .profile-contribution-wave { animation: profile-contribution-wave 8s linear infinite both; }',
    '      @keyframes profile-contribution-wave {',
    '        0%, 8%, 34%, 100% { filter: brightness(1) saturate(1); }',
    '        14%, 20%, 26% { filter: brightness(1.08) saturate(1.55); }',
    '      }',
    '    }',
  ].join('\n');
  const output = marked.replace('</style>', waveStyle + '\n  </style>');
  if (output === marked) throw new Error(file + ' is missing its closing style tag');

  const temporary = file + '.tmp';
  fs.writeFileSync(temporary, output);
  fs.renameSync(temporary, file);
  console.log('Added left-to-right contribution color wave to ' + file + ' (' + cells + ' cells)');
}
