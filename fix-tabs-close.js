const fs = require('fs');
const p = 'src/pages/DatasetDetail.tsx';
const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
console.log('before', JSON.stringify(lines[53]));
if (lines[53] === '};') {
  lines[53] = '];';
  fs.writeFileSync(p, lines.join('\n'));
  console.log('fixed');
} else {
  console.log('no change needed, value was', JSON.stringify(lines[53]));
}
console.log('after', JSON.stringify(fs.readFileSync(p, 'utf8').split(/\r?\n/)[53]));
