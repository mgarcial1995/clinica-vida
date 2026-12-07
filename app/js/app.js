// Punto de entrada: sesión, enrutador por hash y menú según rol.
import { db, configurado, leer } from './api.js';
import { $, esc, notificar } from './ui.js';
import { VERSION_APP } from './config.js';
import { vistaLogin, vistaRegistro } from './vistas/auth.js';
import { vistaReservar, vistaMisCitas, vistaDetalleCita } from './vistas/paciente.js';
import { vistaAgendaMedico, vistaMiDisponibilidad } from './vistas/medico.js';
import { vistaAdminCitas, vistaAdminAgenda, vistaAdminDisponibilidad, vistaAdminConfiguracion } from './vistas/admin.js';

// Estado de sesión compartido por las vistas
export const sesion = { usuario: null, perfil: null, medicoId: null };

// Rutas: patrón -> { vista, roles permitidos }
const RUTAS = [
  { patron: /^#\/login$/,                  vista: vistaLogin,               roles: null },
  { patron: /^#\/registro$/,               vista: vistaRegistro,            roles: null },
  { patron: /^#\/reservar$/,               vista: vistaReservar,            roles: ['paciente'] },
  { patron: /^#\/mis-citas$/,              vista: vistaMisCitas,            roles: ['paciente'] },
  { patron: /^#\/cita\/([0-9a-f-]{36})$/,  vista: vistaDetalleCita,         roles: ['paciente', 'medico', 'admin'] },
  { patron: /^#\/agenda$/,                 vista: vistaAgendaMedico,        roles: ['medico'] },
  { patron: /^#\/mi-disponibilidad$/,      vista: vistaMiDisponibilidad,    roles: ['medico'] },
  { patron: /^#\/admin\/citas$/,           vista: vistaAdminCitas,          roles: ['admin'] },
  { patron: /^#\/admin\/agenda$/,          vista: vistaAdminAgenda,         roles: ['admin'] },
  { patron: /^#\/admin\/disponibilidad$/,  vista: vistaAdminDisponibilidad, roles: ['admin'] },
  { patron: /^#\/admin\/configuracion$/,   vista: vistaAdminConfiguracion,  roles: ['admin'] },
];

const MENU = {
  paciente: [['#/reservar', 'Reservar cita'], ['#/mis-citas', 'Mis citas']],
  medico:   [['#/agenda', 'Mi agenda'], ['#/mi-disponibilidad', 'Disponibilidad y bloqueos']],
  admin:    [['#/admin/citas', 'Citas'], ['#/admin/agenda', 'Agenda por médico'],
             ['#/admin/disponibilidad', 'Disponibilidad y bloqueos'], ['#/admin/configuracion', 'Reglas de citas']],
};

export const rutaInicial = rol => ({ paciente: '#/reservar', medico: '#/agenda', admin: '#/admin/citas' }[rol] || '#/login');

export function ir(ruta) {
  if (location.hash === ruta) enrutar(); else location.hash = ruta;
}

async function cargarPerfil() {
  const { data } = await db.auth.getSession();
  sesion.usuario = data.session?.user ?? null;
  sesion.perfil = null;
  sesion.medicoId = null;
  if (!sesion.usuario) return;
  const filas = await leer(db.from('perfiles').select('id, nombre_completo, rol').eq('id', sesion.usuario.id));
  sesion.perfil = filas[0] ?? null;
  if (sesion.perfil?.rol === 'medico') {
    const med = await leer(db.from('medicos').select('id').eq('perfil_id', sesion.usuario.id));
    sesion.medicoId = med[0]?.id ?? null;
  }
}

function pintarCabecera() {
  const nav = $('#menu');
  const info = $('#usuario-info');
  if (!sesion.perfil) {
    nav.innerHTML = '';
    info.innerHTML = '';
    return;
  }
  const actual = location.hash;
  nav.innerHTML = (MENU[sesion.perfil.rol] || []).map(([href, texto]) =>
    `<a href="${href}" class="${actual.startsWith(href) ? 'activo' : ''}" data-testid="menu-${href.replace(/[#/]/g, '') }">${esc(texto)}</a>`).join('');
  info.innerHTML = `
    <span data-testid="usuario-nombre">${esc(sesion.perfil.nombre_completo)}</span>
    <span class="rol" data-testid="usuario-rol">${esc(sesion.perfil.rol)}</span>
    <button class="btn btn-enlace" id="btn-salir" data-testid="btn-cerrar-sesion">Cerrar sesión</button>`;
  $('#btn-salir').onclick = async () => {
    await db.auth.signOut();
    notificar('Sesión cerrada.');
    ir('#/login');
  };
}

export async function enrutar() {
  const vista = $('#vista');
  if (!configurado) {
    vista.innerHTML = `<section class="tarjeta" data-testid="sin-configurar"><h2>Falta conectar con Supabase</h2>
      <p>No se encontró <code>app/js/supabase/credenciales.js</code>.</p>
      <ol><li>Copia <code>.env.example</code> como <code>.env</code> y completa <code>SUPABASE_URL</code> y <code>SUPABASE_PUBLISHABLE_KEY</code>.</li>
      <li>Ejecuta <code>npm run configurar</code> y recarga esta página.</li></ol></section>`;
    return;
  }
  await cargarPerfil();
  const hash = location.hash || '#/login';
  const ruta = RUTAS.find(r => r.patron.test(hash));

  // Sin sesión: solo rutas públicas. Con sesión: no volver a login/registro.
  if (!ruta) return ir(sesion.perfil ? rutaInicial(sesion.perfil.rol) : '#/login');
  if (ruta.roles && !sesion.perfil) return ir('#/login');
  if (!ruta.roles && sesion.perfil) return ir(rutaInicial(sesion.perfil.rol));
  if (ruta.roles && !ruta.roles.includes(sesion.perfil.rol)) {
    notificar('No tienes acceso a esa sección.', 'error');
    return ir(rutaInicial(sesion.perfil.rol));
  }

  pintarCabecera();
  const params = hash.match(ruta.patron).slice(1);
  try {
    await ruta.vista(vista, ...params);
  } catch (e) {
    vista.innerHTML = `<section class="tarjeta"><p class="mensaje mensaje-error" data-testid="error-vista">${esc(e.message)}</p></section>`;
  }
}

window.addEventListener('hashchange', enrutar);
if (db) {
  db.auth.onAuthStateChange(evento => {
    if (evento === 'SIGNED_OUT') { sesion.usuario = null; sesion.perfil = null; pintarCabecera(); }
  });
}
$('#version').textContent = `v${VERSION_APP}`;
enrutar();
