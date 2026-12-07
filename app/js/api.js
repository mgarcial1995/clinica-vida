// Envoltorios de llamadas a Supabase (la conexión está en ./supabase/cliente.js).
import { db, configurado } from './supabase/cliente.js';

export { db, configurado };

// Traduce errores técnicos a mensajes comprensibles para el usuario.
export function mensajeError(error) {
  if (!error) return '';
  const m = error.message || String(error);
  if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Debes confirmar tu correo antes de iniciar sesión.';
  if (/User already registered/i.test(m)) return 'Ya existe una cuenta con ese correo.';
  if (/Password should be at least/i.test(m)) return 'La contraseña es demasiado corta.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'No se pudo conectar con el servidor. Revisa tu conexión.';
  if (/JWT expired/i.test(m)) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (/permission denied/i.test(m)) return 'No tienes permiso para realizar esta acción.';
  return m; // Los mensajes de las funciones RPC ya están redactados para el usuario
}

// Llama a una función RPC y lanza un Error con mensaje amigable si falla.
export async function rpc(nombre, parametros = {}) {
  const { data, error } = await db.rpc(nombre, parametros);
  if (error) throw new Error(mensajeError(error));
  return data;
}

// Consulta simple a una tabla (lectura protegida por RLS).
export async function leer(consulta) {
  const { data, error } = await consulta;
  if (error) throw new Error(mensajeError(error));
  return data;
}

// Parámetros de negocio configurables (F30)
let cacheConfig = null;
export async function obtenerConfiguracion(forzar = false) {
  if (cacheConfig && !forzar) return cacheConfig;
  const filas = await leer(db.from('configuracion').select('clave, valor, descripcion').order('clave'));
  cacheConfig = Object.fromEntries(filas.map(f => [f.clave, f]));
  return cacheConfig;
}
export function limpiarCacheConfig() { cacheConfig = null; }
