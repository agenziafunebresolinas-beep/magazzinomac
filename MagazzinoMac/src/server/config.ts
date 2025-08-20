import fs from 'fs';
import path from 'path';

function load(){
  const p = path.join(process.cwd(), 'config', 'local.env.json');
  const raw = fs.readFileSync(p,'utf-8');
  return JSON.parse(raw);
}
const C = load();

export default {
  company: () => C.company,
  outputDir: () => C.outputDir,
  sign: () => C.sign,
  sdi: () => C.sdi
}
