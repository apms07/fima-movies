import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

// Lê backend/.env sempre, qualquer que seja a pasta de onde o servidor arranca,
// e tolera ficheiros guardados no Windows com BOM ou em UTF-16.
const file = path.resolve(__dirname, '../.env');
if (fs.existsSync(file)) {
  const raw = fs.readFileSync(file);
  const text = (raw[0] === 0xff && raw[1] === 0xfe ? raw.toString('utf16le') : raw.toString('utf8')).replace(/^\uFEFF/, '');
  for (const [k, v] of Object.entries(dotenv.parse(text))) if (!process.env[k]) process.env[k] = v.trim();
}

if (!process.env.TMDB_BEARER_TOKEN && !process.env.TMDB_API_KEY) {
  console.warn(`\n[!] Sem chave TMDB. Ficheiro procurado: ${file} (${fs.existsSync(file) ? 'existe' : 'NÃO existe'})\n`);
}
