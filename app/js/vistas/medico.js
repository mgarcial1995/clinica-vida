// Vistas del médico: F17 (agenda diaria) y F16/F29 (su propia agenda).
import { rpc } from '../api.js';
import { $, esc, hoyLima, formatoFecha, hhmm, etiquetaEstado, cargando } from '../ui.js';
import { sesion } from '../app.js';
import { gestionAgenda } from './agenda-gestion.js';

// Tabla de agenda reutilizada por el administrador
export async function pintarAgenda(contenedor, fecha, medicoId = null) {
  cargando(contenedor);
  try {
    const filas = await rpc('agenda_medico', { p_fecha: fecha, p_medico_id: medicoId });
    if (!filas.length) {
      contenedor.innerHTML = `<p class="vacio" data-testid="agenda-vacia">No hay citas asignadas para el ${esc(formatoFecha(fecha))}.</p>`;
      return;
    }
    contenedor.innerHTML = `
      <p class="nota" data-testid="agenda-total">${filas.length} cita(s) el ${esc(formatoFecha(fecha))}</p>
      <div class="tabla-scroll"><table data-testid="tabla-agenda">
        <thead><tr><th>Hora</th><th>Paciente</th><th>Motivo</th><th>Estado</th><th></th></tr></thead>
        <tbody>${filas.map(f => `<tr data-testid="fila-agenda">
          <td>${hhmm(f.hora)}</td><td>${esc(f.paciente)}</td><td>${esc(f.motivo || '—')}</td><td>${etiquetaEstado(f.estado)}</td>
          <td><a class="btn btn-enlace" href="#/cita/${f.cita_id}">Ver detalle</a></td></tr>`).join('')}</tbody>
      </table></div>`;
  } catch (e) {
    contenedor.innerHTML = `<p class="mensaje mensaje-error" data-testid="error-agenda">${esc(e.message)}</p>`;
  }
}

export async function vistaAgendaMedico(cont) {
  const hoy = hoyLima();
  cont.innerHTML = `
  <section class="tarjeta">
    <h2>Mi agenda del día</h2>
    <label class="campo-corto">Fecha <input type="date" id="agenda-fecha" value="${hoy}" data-testid="agenda-fecha"></label>
    <div id="agenda"></div>
  </section>`;
  if (!sesion.medicoId) {
    $('#agenda').innerHTML = '<p class="mensaje mensaje-aviso">Tu usuario no está vinculado a un médico. Pide al administrador que lo vincule.</p>';
    return;
  }
  const pintar = () => pintarAgenda($('#agenda'), $('#agenda-fecha').value || hoy);
  $('#agenda-fecha').addEventListener('change', pintar);
  await pintar();
}

export async function vistaMiDisponibilidad(cont) {
  cont.innerHTML = `<h2>Mi disponibilidad y bloqueos</h2><div id="gestion"></div>`;
  if (!sesion.medicoId) {
    $('#gestion').innerHTML = '<p class="mensaje mensaje-aviso">Tu usuario no está vinculado a un médico.</p>';
    return;
  }
  await gestionAgenda($('#gestion'), sesion.medicoId);
}
