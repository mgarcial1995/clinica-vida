// =====================================================================
// Conexión a Supabase (único punto de conexión de la aplicación).
//
// Las credenciales NO se escriben aquí: vienen de credenciales.js, que se
// genera desde el archivo .env con "npm run configurar" (o en Vercel desde
// sus variables de entorno). Ver README, sección "Conectar con Supabase".
// =====================================================================
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

let credenciales = null;
try {
  credenciales = await import('./credenciales.js');
} catch {
  credenciales = null; // aún no se ejecutó "npm run configurar"
}

export const configurado = Boolean(credenciales?.SUPABASE_URL && credenciales?.SUPABASE_KEY);

export const db = configurado
  ? createClient(credenciales.SUPABASE_URL, credenciales.SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export const urlProyecto = credenciales?.SUPABASE_URL ?? null;
