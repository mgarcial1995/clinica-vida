// Lectura y validación de las variables de entorno de Supabase.
// Lo usan configurar-supabase.mjs y verificar-conexion.mjs.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// Lee .env de la raíz (si existe). Las variables ya definidas en el sistema
// (por ejemplo, en Vercel) tienen prioridad sobre el archivo.
export function cargarEnv() {
  const ruta = join(RAIZ, '.env');
  const valores = {};
  if (existsSync(ruta)) {
    for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      valores[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
  return { ...valores, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('SUPABASE_') || k.endsWith('_EMAIL') || k.endsWith('_PASSWORD'))) , _archivo: existsSync(ruta) ? ruta : null };
}

function rolDeJwt(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return payload.role;
  } catch { return null; }
}

// Devuelve { url, key, tipoClave } o lanza un Error con instrucciones claras.
export function validarCredenciales(env) {
  const errores = [];
  let url = (env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || '').trim();
  let tipoClave = null;

  if (!url) errores.push('Falta SUPABASE_URL (Project URL, p. ej. https://abcdefghijklmnopqrst.supabase.co).');
  else if (!/^https:\/\/[^\s/]+$/.test(url)) errores.push(`SUPABASE_URL no es válida: "${url}". Debe ser solo https://<ref>.supabase.co, sin /rest/v1 ni otras rutas.`);
  else if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url))
    console.warn(`⚠  SUPABASE_URL no tiene la forma típica https://<20 caracteres>.supabase.co; se usará tal cual: ${url}`);

  if (!key) errores.push('Falta SUPABASE_PUBLISHABLE_KEY (clave publishable "sb_publishable_..." o la clave legacy "anon").');
  else if (key.startsWith('sb_secret_')) errores.push('Pusiste una clave SECRETA (sb_secret_...). Nunca va en el navegador: usa la "Publishable key".');
  else if (key.startsWith('sb_publishable_')) tipoClave = 'publishable';
  else if (key.split('.').length === 3) {
    const rol = rolDeJwt(key);
    if (rol === 'anon') tipoClave = 'anon (legacy)';
    else if (rol === 'service_role') errores.push('Pusiste la clave service_role. Es secreta y salta toda la seguridad (RLS): usa la clave "anon" o la "Publishable key".');
    else errores.push('La clave no parece una clave anon válida de Supabase.');
  } else errores.push('La clave no tiene un formato reconocido (debe empezar con sb_publishable_ o ser la clave anon legacy eyJ...).');

  if (errores.length) {
    const donde = env._archivo ? `Revisa ${env._archivo}` : 'Crea el archivo .env en la raíz (copia .env.example)';
    throw new Error(`${donde}:\n  - ${errores.join('\n  - ')}`);
  }
  return { url, key, tipoClave };
}
