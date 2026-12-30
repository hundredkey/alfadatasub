const fs = require('fs');
const path = require('path');

const dir = 'c:/Users/hundr/OneDrive/Documents/projects/Apps/vicom/larabills/assets/images/networks/';
const outPath = 'c:/Users/hundr/OneDrive/Documents/projects/Apps/vicom/larabills/constants/NetworkLogos.ts';

const mtn = fs.readFileSync(path.join(dir, 'mtn.png'), 'base64');
const glo = fs.readFileSync(path.join(dir, 'glo.png'), 'base64');
const airtel = fs.readFileSync(path.join(dir, 'airtel.png'), 'base64');
const mobile9 = fs.readFileSync(path.join(dir, '9mobile.png'), 'base64');

const output = `export const NetworkLogosBase64: Record<string, string> = {
  mtn: 'data:image/png;base64,${mtn}',
  glo: 'data:image/png;base64,${glo}',
  airtel: 'data:image/png;base64,${airtel}',
  '9mobile': 'data:image/png;base64,${mobile9}'
};
`;

fs.writeFileSync(outPath, output);
console.log('Successfully wrote NetworkLogos.ts');
