// Vistas del administrador: F13 (citas), F17 (agenda por médico),
// F16/F29 (disponibilidad y bloqueos de cualquier médico), F30 (reglas configurables).
import { db, rpc, leer, obtenerConfiguracion, limpiarCacheConfig } from '../api.js';
import { $, $$, esc, notificar, mostrarMensaje, conBotonOcupado, hoyLima } from '../ui.js';
import { tablaCitas } from './paciente.js';
import { pintarAgenda } from './medico.js';
import { gestionAgenda } from './agenda-gestion.js';

async function selectorMedicos(id) {
  const medicos = await leer(db.from('medicos')
    .select('id, nombre_completo, activo, especialidades(nombre)').order('nombre_completo'));
  return `<select id="${id}" data-testid="${id}"><option value="">Selecciona un médico…</option>
    ${medicos.map(m => `<option value="${m.id}">${esc(m.nombre_completo)} — ${esc(m.especialidades?.nombre)}${m.activo ? '' : ' (inactivo)'}</option>`).join('')}
  </select>`;
}

export async function vistaAdminCitas(cont) {
  cont.innerHTML = `
  <section class="tarjeta">
    <h2>Citas de la clínica</h2>
    <form id="form-buscar" class="fila filtros" novalidate data-testid="form-buscar-citas">
      <label>Desde <input type="date" id="f-desde" data-testid="filtro-desde"></label>
      <label>Hasta <input type="date" id="f-hasta" data-testid="filtro-hasta"></label>
      <label>Estado
        <select id="f-estado" data-testid="filtro-estado">
          <option value="">Todos</option><option>CONFIRMADA</option><option>CANCELADA</option><option>ATENDIDA</option>
        </select></label>
      <div class="acciones-filtro">
        <button class="btn btn-primario" type="submit" data-testid="btn-buscar">Buscar</button>
        <button class="btn btn-secundario" type="button" id="btn-limpiar" data-testid="btn-limpiar">Limpiar</button>
      </div>
    </form>
    <p id="buscar-mensaje" class="mensaje" hidden data-testid="buscar-mensaje"></p>
    <div id="resultado"></div>
  </section>`;
  // DEF-08: los eventos se conectan ANTES de la carga inicial; si no, un clic temprano
  // en "Buscar" hacía el envío nativo del formulario y recargaba la página.
  $('#form-buscar').addEventListener('submit', async ev => {
    ev.preventDefault();
    const filtros = { desde: $('#f-desde').value, hasta: $('#f-hasta').value, estado: $('#f-estado').value };
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta)
      return mostrarMensaje($('#buscar-mensaje'), 'La fecha "desde" no puede ser posterior a la fecha "hasta".');
    mostrarMensaje($('#buscar-mensaje'), '');
    await tablaCitas($('#resultado'), filtros, true);
  });
  $('#btn-limpiar').addEventListener('click', async () => {
    $('#form-buscar').reset();
    mostrarMensaje($('#buscar-mensaje'), '');
    await tablaCitas($('#resultado'), {}, true);
  });
  await tablaCitas($('#resultado'), {}, true);
}

export async function vistaAdminAgenda(cont) {
  cont.innerHTML = `
  <section class="tarjeta">
    <h2>Agenda diaria por médico</h2>
    <div class="fila">
      <label>Médico ${await selectorMedicos('agenda-medico')}</label>
      <label>Fecha <input type="date" id="agenda-fecha" value="${hoyLima()}" data-testid="agenda-fecha"></label>
    </div>
    <div id="agenda"><p class="vacio">Selecciona un médico.</p></div>
  </section>`;
  const pintar = () => $('#agenda-medico').value
    ? pintarAgenda($('#agenda'), $('#agenda-fecha').value, $('#agenda-medico').value)
    : ($('#agenda').innerHTML = '<p class="vacio">Selecciona un médico.</p>');
  $('#agenda-medico').addEventListener('change', pintar);
  $('#agenda-fecha').addEventListener('change', pintar);
}

export async function vistaAdminDisponibilidad(cont) {
  cont.innerHTML = `
  <h2>Disponibilidad y bloqueos</h2>
  <section class="tarjeta"><label>Médico ${await selectorMedicos('gestion-medico')}</label></section>
  <div id="gestion"></div>`;
  $('#gestion-medico').addEventListener('change', () => {
    const id = $('#gestion-medico').value;
    if (id) gestionAgenda($('#gestion'), id); else $('#gestion').innerHTML = '';
  });
}

const RANGOS = {
  anticipacion_min_reserva_min:  { min: 0, max: 1440, unidad: 'minutos' },
  horizonte_max_reserva_dias:    { min: 1, max: 180,  unidad: 'días' },
  anticipacion_min_cambio_horas: { min: 0, max: 168,  unidad: 'horas' },
  max_reprogramaciones:          { min: 0, max: 5,    unidad: 'veces' },
};

export async function vistaAdminConfiguracion(cont) {
  const config = await obtenerConfiguracion(true);
  cont.innerHTML = `
  <section class="tarjeta">
    <h2>Reglas de anticipación y cancelación</h2>
    <p class="nota">Estos valores se aplican inmediatamente a todas las reservas, cancelaciones y reprogramaciones.</p>
    <table data-testid="tabla-configuracion"><thead><tr><th>Regla</th><th>Valor</th><th></th></tr></thead><tbody>
    ${Object.entries(RANGOS).map(([clave, r]) => `
      <tr><td>${esc(config[clave]?.descripcion ?? clave)}<br><span class="nota">Permitido: ${r.min} a ${r.max} ${r.unidad}</span></td>
        <td><input type="number" min="${r.min}" max="${r.max}" step="1" value="${config[clave]?.valor ?? ''}"
             data-clave="${clave}" data-testid="cfg-${clave}" class="campo-numero"></td>
        <td><button class="btn btn-primario" data-guardar="${clave}" data-testid="btn-guardar-${clave}">Guardar</button></td></tr>`).join('')}
    </tbody></table>
    <p id="cfg-mensaje" class="mensaje" hidden data-testid="cfg-mensaje"></p>
  </section>`;

  $$('[data-guardar]', cont).forEach(b => b.addEventListener('click', async () => {
    const clave = b.dataset.guardar;
    const input = $(`[data-clave="${clave}"]`, cont);
    const r = RANGOS[clave];
    const valor = Number(input.value);
    const msg = $('#cfg-mensaje');
    if (input.value === '' || !Number.isInteger(valor) || valor < r.min || valor > r.max)
      return mostrarMensaje(msg, `Ingresa un número entero entre ${r.min} y ${r.max}.`);
    await conBotonOcupado(b, async () => {
      try {
        await rpc('actualizar_configuracion', { p_clave: clave, p_valor: valor });
        limpiarCacheConfig();
        mostrarMensaje(msg, 'Regla actualizada.', 'exito');
        notificar('Regla actualizada.');
      } catch (e) { mostrarMensaje(msg, e.message); }
    });
  }));
}
