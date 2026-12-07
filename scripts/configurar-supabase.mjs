// Genera app/js/supabase/credenciales.js a partir de las variables de entorno.
//   Local:   completar .env en la raíz  →  npm run configurar
//   Vercel:  variables SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY en el proyecto;
//            vercel.json ejecuta este script como build.
// El archivo generado está en .gitignore: las credenciales no se suben a GitHub.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, cargarEnv, validarCredenciales } from './entorno.mjs';

try {
  const { url, key, tipoClave } = validarCredenciales(cargarEnv());
  const destino = join(RAIZ, 'app', 'js', 'supabase', 'credenciales.js');
  mkdirSync(join(RAIZ, 'app', 'js', 'supabase'), { recursive: true });
  writeFileSync(destino,
`// ARCHIVO GENERADO por scripts/configurar-supabase.mjs — no editar a mano ni subir a GitHub.
// Para cambiar los valores: edita .env y ejecuta "npm run configurar".
export const SUPABASE_URL = ${JSON.stringify(url)};
export const SUPABASE_KEY = ${JSON.stringify(key)};
`, 'utf8');
  console.log(`✔ Conexión configurada: ${url} (clave ${tipoClave})`);
  console.log(`  Archivo generado: ${destino}`);
  console.log('  Siguiente paso: npm run verificar');
} catch (e) {
  console.error(`✖ No se pudo configurar Supabase.\n${e.message}`);
  process.exit(1);
}
