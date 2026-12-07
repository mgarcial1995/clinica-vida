// Componente compartido por médico y administrador:
//  - F16 Configurar disponibilidad del médico (rangos semanales + excepciones de agenda)
//  - F29 Bloquear horario no disponible
import { db, rpc, leer } from '../api.js';
import { $, $$, esc, notificar, mostrarMensaje, confirmar, conBotonOcupado,
         hoyLima, formatoFecha, hhmm, DIAS_SEMANA, opcionesHora, cargando } from '../ui.js';

export async function gestionAgenda(cont, medicoId) {
  cargando(cont);
  const hoy = hoyLima();
  const [disp, excepciones, bloqueos] = await Promise.all([
    leer(db.from('disponibilidad').select('id, dia_semana, hora_inicio, hora_fin').eq('medico_id', medicoId)
      .order('dia_semana').order('hora_inicio')),
    leer(db.from('excepciones_agenda').select('id, fecha, motivo').eq('medico_id', medicoId).gte('fecha', hoy).order('fecha')),
    leer(db.from('bloqueos_horario').select('id, fecha, hora_inicio, hora_fin, motivo').eq('medico_id', medicoId)
      .eq('activo', true).gte('fecha', hoy).order('fecha').order('hora_inicio')),
  ]);

  cont.innerHTML = `
  <div class="rejilla-2">
    <section class="tarjeta" data-testid="seccion-disponibilidad">
      <h3>Disponibilidad semanal</h3>
      ${disp.length ? `<table data-testid="tabla-disponibilidad"><thead><tr><th>Día</th><th>Desde</th><th>Hasta</th><th></th></tr></thead><tbody>
        ${disp.map(d => `<tr data-testid="fila-disponibilidad">
          <td>${DIAS_SEMANA[d.dia_semana]}</td><td>${hhmm(d.hora_inicio)}</td><td>${hhmm(d.hora_fin)}</td>
          <td><button class="btn btn-enlace" data-eliminar-disp="${d.id}" data-testid="btn-eliminar-disponibilidad">Eliminar</button></td></tr>`).join('')}
        </tbody></table>` : '<p class="vacio" data-testid="sin-disponibilidad">Sin disponibilidad registrada.</p>'}
      <form id="form-disp" class="fila" novalidate data-testid="form-disponibilidad">
        <label>Día <select id="disp-dia" data-testid="disp-dia"><option value="">Selecciona…</option>
          ${DIAS_SEMANA.slice(1).map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select></label>
        <label>Desde <select id="disp-inicio" data-testid="disp-inicio">${opcionesHora()}</select></label>
        <label>Hasta <select id="disp-fin" data-testid="disp-fin">${opcionesHora()}</select></label>
        <button class="btn btn-primario" type="submit" data-testid="btn-agregar-disponibilidad">Agregar rango</button>
      </form>
      <p id="disp-mensaje" class="mensaje" hidden data-testid="disp-mensaje"></p>

      <h3>Excepciones de agenda (días sin atención)</h3>
      ${excepciones.length ? `<ul class="lista" data-testid="lista-excepciones">${excepciones.map(x => `
        <li data-testid="item-excepcion">${esc(formatoFecha(x.fecha))} — ${esc(x.motivo)}
          <button class="btn btn-enlace" data-eliminar-exc="${x.id}" data-testid="btn-eliminar-excepcion">Quitar</button></li>`).join('')}</ul>`
        : '<p class="vacio">Sin excepciones próximas.</p>'}
      <form id="form-exc" class="fila" novalidate data-testid="form-excepcion">
        <label>Fecha <input type="date" id="exc-fecha" min="${hoy}" data-testid="exc-fecha"></label>
        <label>Motivo <input type="text" id="exc-motivo" maxlength="200" data-testid="exc-motivo"></label>
        <button class="btn btn-primario" type="submit" data-testid="btn-agregar-excepcion">Registrar excepción</button>
      </form>
      <p id="exc-mensaje" class="mensaje" hidden data-testid="exc-mensaje"></p>
    </section>

    <section class="tarjeta" data-testid="seccion-bloqueos">
      <h3>Bloqueo de horarios</h3>
      <p class="nota">Un bloqueo retira los turnos de ese intervalo y evita nuevas reservas. No se puede bloquear un intervalo que ya tiene citas confirmadas.</p>
      ${bloqueos.length ? `<table data-testid="tabla-bloqueos"><thead><tr><th>Fecha</th><th>Intervalo</th><th>Motivo</th><th></th></tr></thead><tbody>
        ${bloqueos.map(b => `<tr data-testid="fila-bloqueo">
          <td>${esc(formatoFecha(b.fecha))}</td><td>${hhmm(b.hora_inicio)}–${hhmm(b.hora_fin)}</td><td>${esc(b.motivo)}</td>
          <td><button class="btn btn-enlace" data-desbloquear="${b.id}" data-testid="btn-desbloquear">Desbloquear</button></td></tr>`).join('')}
        </tbody></table>` : '<p class="vacio" data-testid="sin-bloqueos">Sin bloqueos activos.</p>'}
      <form id="form-bloq" novalidate data-testid="form-bloqueo">
        <div class="fila">
          <label>Fecha <input type="date" id="bloq-fecha" min="${hoy}" data-testid="bloq-fecha"></label>
          <label>Desde <select id="bloq-inicio" data-testid="bloq-inicio">${opcionesHora()}</select></label>
          <label>Hasta <select id="bloq-fin" data-testid="bloq-fin">${opcionesHora()}</select></label>
        </div>
        <label>Motivo <input type="text" id="bloq-motivo" maxlength="200" data-testid="bloq-motivo"></label>
        <button class="btn btn-primario" type="submit" data-testid="btn-bloquear">Bloquear intervalo</button>
      </form>
      <p id="bloq-mensaje" class="mensaje" hidden data-testid="bloq-mensaje"></p>
    </section>
  </div>`;

  const recargar = () => gestionAgenda(cont, medicoId);

  // --- F16: agregar rango
  $('#form-disp').addEventListener('submit', async ev => {
    ev.preventDefault();
    const dia = $('#disp-dia').value, ini = $('#disp-inicio').value, fin = $('#disp-fin').value, msg = $('#disp-mensaje');
    if (!dia || !ini || !fin) return mostrarMensaje(msg, 'Completa día, hora de inicio y hora de fin.');
    if (fin <= ini) return mostrarMensaje(msg, 'La hora de fin debe ser posterior a la hora de inicio.');
    await conBotonOcupado(ev.submitter, async () => {
      try {
        await rpc('agregar_disponibilidad', { p_medico_id: medicoId, p_dia_semana: Number(dia), p_hora_inicio: ini, p_hora_fin: fin });
        notificar('Rango de disponibilidad agregado.');
        await recargar();
      } catch (e) { mostrarMensaje(msg, e.message); }
    });
  });

  $$('[data-eliminar-disp]', cont).forEach(b => b.addEventListener('click', async () => {
    if (!await confirmar('Eliminar rango', '¿Eliminar este rango de disponibilidad?', 'Eliminar')) return;
    try {
      await rpc('eliminar_disponibilidad', { p_disponibilidad_id: b.dataset.eliminarDisp });
      notificar('Rango eliminado.');
      await recargar();
    } catch (e) { mostrarMensaje($('#disp-mensaje'), e.message); }
  }));

  // --- F16: excepciones
  $('#form-exc').addEventListener('submit', async ev => {
    ev.preventDefault();
    const fecha = $('#exc-fecha').value, motivo = $('#exc-motivo').value.trim(), msg = $('#exc-mensaje');
    if (!fecha || !motivo) return mostrarMensaje(msg, 'Indica la fecha y el motivo.');
    if (fecha < hoy) return mostrarMensaje(msg, 'La fecha debe ser hoy o posterior.');
    await conBotonOcupado(ev.submitter, async () => {
      try {
        await rpc('agregar_excepcion', { p_medico_id: medicoId, p_fecha: fecha, p_motivo: motivo });
        notificar('Excepción registrada.');
        await recargar();
      } catch (e) { mostrarMensaje(msg, e.message); }
    });
  });

  $$('[data-eliminar-exc]', cont).forEach(b => b.addEventListener('click', async () => {
    try {
      await rpc('eliminar_excepcion', { p_excepcion_id: b.dataset.eliminarExc });
      notificar('Excepción eliminada.');
      await recargar();
    } catch (e) { mostrarMensaje($('#exc-mensaje'), e.message); }
  }));

  // --- F29: bloqueos
  $('#form-bloq').addEventListener('submit', async ev => {
    ev.preventDefault();
    const fecha = $('#bloq-fecha').value, ini = $('#bloq-inicio').value, fin = $('#bloq-fin').value;
    const motivo = $('#bloq-motivo').value.trim(), msg = $('#bloq-mensaje');
    if (!fecha || !ini || !fin || !motivo) return mostrarMensaje(msg, 'Completa fecha, intervalo y motivo.');
    if (fin <= ini) return mostrarMensaje(msg, 'La hora de fin debe ser posterior a la hora de inicio.');
    await conBotonOcupado(ev.submitter, async () => {
      try {
        await rpc('bloquear_horario', { p_medico_id: medicoId, p_fecha: fecha, p_hora_inicio: ini, p_hora_fin: fin, p_motivo: motivo });
        notificar('Intervalo bloqueado.');
        await recargar();
      } catch (e) { mostrarMensaje(msg, e.message); }
    });
  });

  $$('[data-desbloquear]', cont).forEach(b => b.addEventListener('click', async () => {
    try {
      await rpc('desbloquear_horario', { p_bloqueo_id: b.dataset.desbloquear });
      notificar('Intervalo desbloqueado.');
      await recargar();
    } catch (e) { mostrarMensaje($('#bloq-mensaje'), e.message); }
  }));
}
