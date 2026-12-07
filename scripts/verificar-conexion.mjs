// Verifica contra el proyecto REAL de Supabase:
//   1) que la URL y la clave sean válidas,
//   2) que el SQL (instalar_todo.sql) esté instalado,
//   3) la configuración de confirmación de correo,
//   4) (si hay cuentas de prueba en .env) que el inicio de sesión, la RLS y los datos semilla funcionen.
// Uso: npm run verificar
import { cargarEnv, validarCredenciales } from './entorno.mjs';

const ok = m => console.log(`  ✔ ${m}`);
const mal = m => { console.log(`  ✖ ${m}`); fallos++; };
const aviso = m => console.log(`  ⚠ ${m}`);
let fallos = 0;

async function pedir(url, opciones = {}) {
  const r = await fetch(url, opciones);
  let cuerpo = null;
  try { cuerpo = await r.json(); } catch { /* sin JSON */ }
  return { status: r.status, cuerpo };
}

const env = cargarEnv();
let cred;
try { cred = validarCredenciales(env); }
catch (e) { console.error(`✖ ${e.message}`); process.exit(1); }
const { url, key } = cred;
const base = { apikey: key };

console.log(`\nVerificando ${url}\n`);

// 1) Credenciales
console.log('1. Credenciales');
let ajustes;
try {
  const r = await pedir(`${url}/auth/v1/settings`, { headers: base });
  if (r.status === 200) { ok(`URL y clave válidas (${cred.tipoClave})`); ajustes = r.cuerpo; }
  else if (r.status === 401) mal('La clave no corresponde a este proyecto o fue desactivada (HTTP 401).');
  else mal(`Respuesta inesperada del servicio de autenticación: HTTP ${r.status}`);
} catch (e) {
  mal(`No se pudo conectar con ${url}: ${e.cause?.code || e.message}. Revisa la URL o si el proyecto está pausado.`);
  console.log(`\nResultado: ${fallos} problema(s).`); process.exit(1);
}

// 2) Esquema instalado (sin sesión: deben existir pero estar protegidos)
console.log('2. Base de datos (instalar_todo.sql)');
for (const tabla of ['perfiles', 'especialidades', 'medicos', 'disponibilidad', 'citas', 'configuracion']) {
  const r = await pedir(`${url}/rest/v1/${tabla}?select=*&limit=1`, { headers: base });
  if (r.cuerpo?.code === 'PGRST205' || r.status === 404) mal(`No existe la tabla "${tabla}": ejecuta supabase/instalar_todo.sql en el SQL Editor.`);
  else if (r.status === 401 || r.status === 403 || r.cuerpo?.code === '42501') ok(`Tabla "${tabla}" existe y está protegida para usuarios sin sesión`);
  else if (r.status === 200) mal(`La tabla "${tabla}" es legible SIN iniciar sesión: revisa 03_seguridad.sql (RLS/permisos).`);
  else aviso(`Tabla "${tabla}": HTTP ${r.status} ${r.cuerpo?.message || ''}`);
}
// Se llama a cada función con sus parámetros reales en null: si existe, el usuario sin sesión
// recibe "permission denied" (correcto); si no existe, PostgREST responde PGRST202 (404).
const FUNCIONES = {
  horarios_disponibles: ['p_medico_id', 'p_fecha'],
  reservar_cita: ['p_medico_id', 'p_fecha', 'p_hora', 'p_motivo'],
  reprogramar_cita: ['p_cita_id', 'p_fecha', 'p_hora'],
  bloquear_horario: ['p_medico_id', 'p_fecha', 'p_hora_inicio', 'p_hora_fin', 'p_motivo'],
};
for (const [fn, params] of Object.entries(FUNCIONES)) {
  const r = await pedir(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...base, 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(params.map(p => [p, null]))) });
  if (r.status === 404 || r.cuerpo?.code === 'PGRST202') mal(`No existe la función "${fn}": ejecuta supabase/instalar_todo.sql.`);
  else if (r.status === 401 || r.status === 403 || r.cuerpo?.code === '42501') ok(`Función "${fn}" instalada y bloqueada para usuarios sin sesión`);
  else if (r.status === 200) mal(`La función "${fn}" se ejecutó SIN sesión: revisa los GRANT de 03_seguridad.sql.`);
  else aviso(`Función "${fn}": HTTP ${r.status} ${r.cuerpo?.message || ''}`);
}

// 3) Confirmación de correo
console.log('3. Autenticación');
if (ajustes) {
  if (ajustes.external?.email === false) mal('El proveedor Email está desactivado: actívalo en Authentication → Sign In / Providers.');
  else ok('Inicio de sesión con correo habilitado');
  if (ajustes.mailer_autoconfirm) ok('"Confirm email" desactivado: las cuentas ficticias pueden ingresar de inmediato');
  else aviso('"Confirm email" está ACTIVADO: cada cuenta nueva debe confirmarse por correo. Para pruebas, desactívalo en Authentication → Sign In / Providers → Email.');
}

// 4) Prueba con sesión real (opcional)
console.log('4. Sesión real con cuenta de prueba');
const email = env.PACIENTE1_EMAIL, password = env.PACIENTE1_PASSWORD;
if (!email || !password) {
  aviso('Sin PACIENTE1_EMAIL / PACIENTE1_PASSWORD en .env: se omite (agrégalos después de crear la cuenta desde la web).');
} else {
  const r = await pedir(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { ...base, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  if (r.status !== 200) {
    mal(`No se pudo iniciar sesión con ${email}: ${r.cuerpo?.error_description || r.cuerpo?.msg || r.cuerpo?.message || 'HTTP ' + r.status}. ¿La cuenta existe y está confirmada?`);
  } else {
    ok(`Inicio de sesión correcto como ${email}`);
    const auth = { ...base, Authorization: `Bearer ${r.cuerpo.access_token}` };
    const perfil = await pedir(`${url}/rest/v1/perfiles?select=nombre_completo,rol`, { headers: auth });
    if (perfil.status === 200 && perfil.cuerpo.length === 1) ok(`Perfil creado por el trigger: ${perfil.cuerpo[0].nombre_completo} (rol ${perfil.cuerpo[0].rol})`);
    else mal('No se encontró el perfil del usuario (¿se ejecutó 02_funciones.sql con el trigger al_crear_usuario?).');
    const cfg = await pedir(`${url}/rest/v1/configuracion?select=clave,valor`, { headers: auth });
    if (cfg.status === 200 && cfg.cuerpo.length === 4) ok(`Parámetros F30 cargados: ${cfg.cuerpo.map(c => `${c.clave}=${c.valor}`).join(', ')}`);
    else mal('La tabla configuracion no tiene los 4 parámetros: ejecuta 04_semilla.sql.');
    const esp = await pedir(`${url}/rest/v1/especialidades?select=nombre&activa=eq.true`, { headers: auth });
    if (esp.status === 200 && esp.cuerpo.length >= 4) ok(`Especialidades activas: ${esp.cuerpo.map(e => e.nombre).join(', ')}`);
    else mal('No hay especialidades activas: ejecuta 04_semilla.sql.');
    const citasAjenas = await pedir(`${url}/rest/v1/citas?select=id&paciente_id=neq.${r.cuerpo.user.id}`, { headers: auth });
    if (citasAjenas.status === 200 && citasAjenas.cuerpo.length === 0) ok('RLS: el paciente no ve citas de otros pacientes');
    else if (citasAjenas.status === 200) mal(`RLS: el paciente ve ${citasAjenas.cuerpo.length} cita(s) ajena(s). Revisa 03_seguridad.sql.`);
    const escritura = await pedir(`${url}/rest/v1/citas`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ paciente_id: r.cuerpo.user.id, medico_id: r.cuerpo.user.id, fecha: '2099-01-01', hora: '09:00' }) });
    if (escritura.status === 401 || escritura.status === 403 || escritura.cuerpo?.code === '42501') ok('Seguridad: no se puede insertar citas directo en la tabla (solo por RPC)');
    else mal(`Seguridad: insertar directo en citas respondió HTTP ${escritura.status}. Revisa 03_seguridad.sql.`);
  }
}

console.log(fallos ? `\nResultado: ${fallos} problema(s) por resolver.\n` : '\nResultado: conexión real verificada. Puedes abrir la app.\n');
process.exit(fallos ? 1 : 0);
