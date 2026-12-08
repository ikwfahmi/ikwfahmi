const fs = require('node:fs');
const path = require('node:path');

const directory = process.argv[2] || 'profile-3d-contrib';

for (const name of ['day-animated.svg', 'night-animated.svg']) {
  const file = path.join(directory, name);
  const svg = fs.readFileSync(file, 'utf8');
  const viewBox = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/);

  if (!viewBox || !svg.includes('repeatCount="1"')) {
    throw new Error(file + ' does not look like the expected generated animated chart');
  }
  if (svg.includes('profile-chart-motion')) {
    throw new Error(file + ' already has the looping highlight');
  }

  const values = viewBox[1].trim().split(/\s+/).map(Number);
  const [x, y, width, height] = values;
  if (!values.every(Number.isFinite) || width < 1280 || height < 850) {
    throw new Error(file + ' has an unsupported viewBox: ' + viewBox[1]);
  }

  const color = name.startsWith('night') ? '#ccf5df' : '#3157d5';
  const motion = [
    '  <defs>',
    '    <linearGradient id="profile-chart-motion-gradient" x1="0" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse">',
    '      <stop offset="0" stop-color="' + color + '" stop-opacity="0" />',
    '      <stop offset="0.5" stop-color="' + color + '" stop-opacity="0.28" />',
    '      <stop offset="1" stop-color="' + color + '" stop-opacity="0" />',
    '    </linearGradient>',
    '    <clipPath id="profile-chart-motion-clip">',
    '      <path d="M28 232 164 138 1224 610 1090 830Z" />',
    '    </clipPath>',
    '  </defs>',
    '  <g id="profile-chart-motion" clip-path="url(#profile-chart-motion-clip)">',
    '    <rect x="0" y="110" width="100" height="740" fill="url(#profile-chart-motion-gradient)">',
    '      <animateTransform attributeName="transform" type="translate" from="-120 0" to="1200 0" dur="8s" repeatCount="indefinite" />',
    '    </rect>',
    '  </g>',
  ].join('\n');
  const output = svg.replace(/<\/svg>\s*$/, motion + '\n</svg>\n');
  if (output === svg) throw new Error(file + ' is missing its closing SVG tag');

  const temporary = file + '.tmp';
  fs.writeFileSync(temporary, output);
  fs.renameSync(temporary, file);
  console.log('Added looping chart highlight to ' + file);
}
