// Vistas del paciente:
//  - Reservar cita: F06 (horarios disponibles), F07 (reservar), F08 (doble reserva), F30 (reglas)
//  - Mis citas:     F13 (buscar por fecha o estado)
//  - Detalle:       F12 (detalle), F11 (reprogramar), cancelar (soporte, regla F30)
import { db, rpc, leer, obtenerConfiguracion } from '../api.js';
import { $, $$, esc, notificar, mostrarMensaje, confirmar, conBotonOcupado,
         hoyLima, sumarDias, formatoFecha, hhmm, etiquetaEstado, cargando } from '../ui.js';
import { ir, sesion } from '../app.js';

// ---------------------------------------------------------------------
// Componente reutilizable: selector de turnos libres (F06)
// ---------------------------------------------------------------------
async function pintarTurnos(contenedor, medicoId, fecha, alElegir) {
  contenedor.innerHTML = '';
  if (!medicoId || !fecha) return;
  cargando(contenedor, 'Buscando horarios disponibles…');
  try {
    const turnos = await rpc('horarios_disponibles', { p_medico_id: medicoId, p_fecha: fecha });
    if (!turnos.length) {
      contenedor.innerHTML = `<p class="vacio" data-testid="sin-horarios">No hay horarios disponibles para esa fecha. Prueba con otro día.</p>`;
      return;
    }
    contenedor.innerHTML = `<div class="turnos" data-testid="lista-horarios">${turnos.map(t =>
      `<button type="button" class="turno" data-hora="${hhmm(t.hora)}" data-testid="turno-${hhmm(t.hora).replace(':', '')}">${hhmm(t.hora)}</button>`).join('')}</div>`;
    $$('.turno', contenedor).forEach(b => b.addEventListener('click', () => {
      $$('.turno', contenedor).forEach(x => x.classList.remove('seleccionado'));
      b.classList.add('seleccionado');
      alElegir(b.dataset.hora);
    }));
  } catch (e) {
    contenedor.innerHTML = `<p class="mensaje mensaje-error" data-testid="error-horarios">${esc(e.message)}</p>`;
  }
}

// ---------------------------------------------------------------------
// Reservar cita
// ---------------------------------------------------------------------
export async function vistaReservar(cont) {
  const [config, especialidades] = await Promise.all([
    obtenerConfiguracion(),
    leer(db.from('especialidades').select('id, nombre, descripcion').eq('activa', true).order('nombre')),
  ]);
  const hoy = hoyLima();
  const max = sumarDias(hoy, config.horizonte_max_reserva_dias?.valor ?? 30);
  const minAnt = config.anticipacion_min_reserva_min?.valor ?? 120;

  cont.innerHTML = `
  <section class="tarjeta">
    <h2>Reservar una cita</h2>
    <p class="nota">Puedes reservar con al menos ${minAnt} minutos de anticipación y hasta el ${esc(formatoFecha(max))}.</p>
    <form id="form-reserva" novalidate data-testid="form-reserva">
      <div class="fila">
        <label>Especialidad
          <select id="sel-especialidad" data-testid="sel-especialidad">
            <option value="">Selecciona…</option>
            ${especialidades.map(e => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}
          </select></label>
        <label>Médico
          <select id="sel-medico" data-testid="sel-medico" disabled><option value="">Primero elige especialidad</option></select></label>
        <label>Fecha
          <input type="date" id="inp-fecha" min="${hoy}" max="${max}" data-testid="inp-fecha"></label>
      </div>
      <h3>Horarios disponibles</h3>
      <div id="turnos" data-testid="contenedor-horarios"><p class="vacio">Elige médico y fecha para ver los horarios.</p></div>
      <label>Motivo de la consulta (opcional, sin datos clínicos sensibles)
        <textarea id="inp-motivo" maxlength="300" rows="2" data-testid="inp-motivo"></textarea></label>
      <p id="reserva-resumen" class="resumen" hidden data-testid="reserva-resumen"></p>
      <p id="reserva-mensaje" class="mensaje" hidden data-testid="reserva-mensaje"></p>
      <button class="btn btn-primario" type="submit" data-testid="btn-confirmar-reserva">Confirmar reserva</button>
    </form>
  </section>`;

  let horaElegida = null;
  const selEsp = $('#sel-especialidad'), selMed = $('#sel-medico'), inpFecha = $('#inp-fecha');
  const msg = $('#reserva-mensaje'), resumen = $('#reserva-resumen');

  const refrescarTurnos = () => {
    horaElegida = null;
    resumen.hidden = true;
    pintarTurnos($('#turnos'), selMed.value, inpFecha.value, hora => {
      horaElegida = hora;
      resumen.hidden = false;
      resumen.textContent = `${selMed.selectedOptions[0].textContent} · ${formatoFecha(inpFecha.value)} · ${hora}`;
      mostrarMensaje(msg, '');
    });
  };

  // F05 (soporte): médicos activos de la especialidad elegida
  selEsp.addEventListener('change', async () => {
    selMed.innerHTML = '<option value="">Cargando…</option>';
    selMed.disabled = true;
    $('#turnos').innerHTML = '';
    if (!selEsp.value) { selMed.innerHTML = '<option value="">Primero elige especialidad</option>'; return; }
    const medicos = await leer(db.from('medicos').select('id, nombre_completo')
      .eq('especialidad_id', selEsp.value).eq('activo', true).order('nombre_completo'));
    selMed.innerHTML = medicos.length
      ? '<option value="">Selecciona…</option>' + medicos.map(m => `<option value="${m.id}">${esc(m.nombre_completo)}</option>`).join('')
      : '<option value="">No hay médicos activos</option>';
    selMed.disabled = !medicos.length;
  });
  selMed.addEventListener('change', refrescarTurnos);
  inpFecha.addEventListener('change', refrescarTurnos);

  $('#form-reserva').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!selEsp.value || !selMed.value || !inpFecha.value) return mostrarMensaje(msg, 'Selecciona especialidad, médico y fecha.');
    if (inpFecha.value < hoy) return mostrarMensaje(msg, 'No puedes elegir una fecha pasada.');
    if (inpFecha.value > max) return mostrarMensaje(msg, `Solo puedes reservar hasta el ${formatoFecha(max)}.`);
    if (!horaElegida) return mostrarMensaje(msg, 'Selecciona un horario disponible.');

    await conBotonOcupado(ev.submitter || $('[data-testid="btn-confirmar-reserva"]'), async () => {
      try {
        const id = await rpc('reservar_cita', {
          p_medico_id: selMed.value, p_fecha: inpFecha.value, p_hora: horaElegida + ':00',
          p_motivo: $('#inp-motivo').value.trim() || null,
        });
        notificar('Cita reservada correctamente.');
        ir(`#/cita/${id}`);
      } catch (e) {
        mostrarMensaje(msg, e.message);
        // No se refrescan los turnos automáticamente: el usuario ve el error y elige otro
        // (esto además permite probar F08 con dos sesiones simultáneas)
      }
    });
  });
}

// ---------------------------------------------------------------------
// Mis citas + búsqueda (F13)
// ---------------------------------------------------------------------
export async function vistaMisCitas(cont) {
  cont.innerHTML = `
  <section class="tarjeta">
    <h2>Mis citas</h2>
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
    await tablaCitas($('#resultado'), filtros, false);
  });
  $('#btn-limpiar').addEventListener('click', async () => {
    $('#form-buscar').reset();
    mostrarMensaje($('#buscar-mensaje'), '');
    await tablaCitas($('#resultado'), {}, false);
  });
  await tablaCitas($('#resultado'), {}, false);
}

// Tabla de citas compartida con el panel de administración
let ultimaBusqueda = 0;
export async function tablaCitas(contenedor, { desde, hasta, estado } = {}, mostrarPaciente = false) {
  const turno = ++ultimaBusqueda;   // DEF-08: descartar respuestas de búsquedas anteriores
  cargando(contenedor);
  try {
    const citas = await rpc('buscar_citas', {
      p_desde: desde || null, p_hasta: hasta || null, p_estado: estado || null,
    });
    if (turno !== ultimaBusqueda) return;
    if (!citas.length) {
      contenedor.innerHTML = `<p class="vacio" data-testid="sin-citas">No se encontraron citas con esos criterios.</p>`;
      return;
    }
    contenedor.innerHTML = `
    <p class="nota" data-testid="total-citas">${citas.length} cita(s) encontrada(s)</p>
    <div class="tabla-scroll"><table data-testid="tabla-citas">
      <thead><tr><th>Fecha</th><th>Hora</th>${mostrarPaciente ? '<th>Paciente</th>' : ''}<th>Médico</th><th>Especialidad</th><th>Estado</th><th></th></tr></thead>
      <tbody>${citas.map(c => `
        <tr data-testid="fila-cita" data-id="${c.id}" data-estado="${esc(c.estado)}">
          <td>${esc(formatoFecha(c.fecha))}</td><td>${hhmm(c.hora)}</td>
          ${mostrarPaciente ? `<td>${esc(c.paciente)}</td>` : ''}
          <td>${esc(c.medico)}</td><td>${esc(c.especialidad)}</td><td>${etiquetaEstado(c.estado)}</td>
          <td><a class="btn btn-enlace" href="#/cita/${c.id}" data-testid="ver-detalle">Ver detalle</a></td>
        </tr>`).join('')}</tbody>
    </table></div>`;
  } catch (e) {
    if (turno !== ultimaBusqueda) return;
    contenedor.innerHTML = `<p class="mensaje mensaje-error" data-testid="error-busqueda">${esc(e.message)}</p>`;
  }
}

// ---------------------------------------------------------------------
// Detalle de una cita (F12) + cancelar + reprogramar (F11)
// ---------------------------------------------------------------------
export async function vistaDetalleCita(cont, citaId) {
  cargando(cont);
  const [c, config] = await Promise.all([rpc('detalle_cita', { p_cita_id: citaId }), obtenerConfiguracion()]);
  const horas = config.anticipacion_min_cambio_horas?.valor ?? 24;
  const esPaciente = sesion.perfil?.rol === 'paciente';
  const volver = esPaciente ? '#/mis-citas' : sesion.perfil?.rol === 'medico' ? '#/agenda' : '#/admin/citas';

  const historial = c.historial.map(h => {
    const cuando = new Date(h.creado_en).toLocaleString('es-PE', { timeZone: 'America/Lima' });
    const detalle = h.accion === 'REPROGRAMADA'
      ? `de ${formatoFecha(h.fecha_anterior)} ${h.hora_anterior} a ${formatoFecha(h.fecha_nueva)} ${h.hora_nueva}`
      : h.accion === 'CREADA' ? `para ${formatoFecha(h.fecha_nueva)} ${h.hora_nueva}` : '';
    return `<li><strong>${esc(h.accion)}</strong> ${esc(detalle)} <span class="nota">(${esc(cuando)})</span></li>`;
  }).join('');

  let avisoReglas = '';
  if (esPaciente && c.estado === 'CONFIRMADA' && !c.puede_cancelar)
    avisoReglas = `Esta cita ya no puede cancelarse ni reprogramarse: el plazo vence ${horas} horas antes de la cita.`;
  else if (esPaciente && c.estado === 'CONFIRMADA' && !c.puede_reprogramar)
    avisoReglas = `Esta cita ya alcanzó el máximo de ${c.max_reprogramaciones} reprogramaciones.`;

  cont.innerHTML = `
  <section class="tarjeta" data-testid="detalle-cita" data-id="${c.id}">
    <a href="${volver}" class="btn btn-enlace">← Volver</a>
    <h2>Detalle de la cita</h2>
    <dl class="detalle">
      <dt>Fecha</dt><dd data-testid="detalle-fecha" data-valor="${c.fecha}">${esc(formatoFecha(c.fecha))}</dd>
      <dt>Hora</dt><dd data-testid="detalle-hora">${esc(c.hora)}</dd>
      <dt>Médico</dt><dd data-testid="detalle-medico">${esc(c.medico)}</dd>
      <dt>Especialidad</dt><dd data-testid="detalle-especialidad">${esc(c.especialidad)}</dd>
      ${esPaciente ? '' : `<dt>Paciente</dt><dd data-testid="detalle-paciente">${esc(c.paciente)}</dd>`}
      <dt>Estado</dt><dd data-testid="detalle-estado" data-valor="${esc(c.estado)}">${etiquetaEstado(c.estado)}</dd>
      <dt>Motivo</dt><dd data-testid="detalle-motivo">${esc(c.motivo || '—')}</dd>
      <dt>Reprogramaciones</dt><dd data-testid="detalle-reprogramaciones">${c.reprogramaciones} de ${c.max_reprogramaciones}</dd>
      <dt>Código</dt><dd class="codigo">${esc(c.id)}</dd>
    </dl>
    ${avisoReglas ? `<p class="mensaje mensaje-aviso" data-testid="aviso-reglas">${esc(avisoReglas)}</p>` : ''}
    <div class="acciones">
      ${c.puede_reprogramar ? '<button class="btn btn-primario" id="btn-reprogramar" data-testid="btn-reprogramar">Reprogramar</button>' : ''}
      ${c.puede_cancelar ? '<button class="btn btn-peligro" id="btn-cancelar" data-testid="btn-cancelar-cita">Cancelar cita</button>' : ''}
    </div>
    <p id="detalle-mensaje" class="mensaje" hidden data-testid="detalle-mensaje"></p>
    <div id="panel-reprogramar" hidden data-testid="panel-reprogramar"></div>
    <h3>Historial</h3>
    <ul class="historial" data-testid="historial">${historial || '<li>Sin movimientos</li>'}</ul>
  </section>`;

  $('#btn-cancelar')?.addEventListener('click', async ev => {
    const ok = await confirmar('Cancelar cita', `¿Seguro que deseas cancelar la cita del ${formatoFecha(c.fecha)} a las ${c.hora}?`, 'Sí, cancelar');
    if (!ok) return;
    await conBotonOcupado(ev.target, async () => {
      try {
        await rpc('cancelar_cita', { p_cita_id: c.id });
        notificar('Cita cancelada correctamente.');
        await vistaDetalleCita(cont, c.id);
      } catch (e) { mostrarMensaje($('#detalle-mensaje'), e.message); }
    });
  });

  $('#btn-reprogramar')?.addEventListener('click', () => panelReprogramar(cont, c, config));
}

async function panelReprogramar(cont, c, config) {
  const panel = $('#panel-reprogramar');
  const hoy = hoyLima();
  const max = sumarDias(hoy, config.horizonte_max_reserva_dias?.valor ?? 30);
  panel.hidden = false;
  panel.innerHTML = `
    <h3>Reprogramar con ${esc(c.medico)}</h3>
    <label>Nueva fecha <input type="date" id="rep-fecha" min="${hoy}" max="${max}" data-testid="rep-fecha"></label>
    <div id="rep-turnos" data-testid="rep-contenedor-horarios"></div>
    <p id="rep-mensaje" class="mensaje" hidden data-testid="rep-mensaje"></p>
    <div class="acciones">
      <button class="btn btn-secundario" id="rep-cerrar" data-testid="rep-cerrar">Cerrar</button>
      <button class="btn btn-primario" id="rep-confirmar" data-testid="btn-confirmar-reprogramacion">Confirmar nuevo horario</button>
    </div>`;
  let hora = null;
  $('#rep-fecha').addEventListener('change', () => {
    hora = null;
    pintarTurnos($('#rep-turnos'), c.medico_id, $('#rep-fecha').value, h => { hora = h; mostrarMensaje($('#rep-mensaje'), ''); });
  });
  $('#rep-cerrar').onclick = () => { panel.hidden = true; panel.innerHTML = ''; };
  $('#rep-confirmar').addEventListener('click', async ev => {
    const fecha = $('#rep-fecha').value;
    if (!fecha) return mostrarMensaje($('#rep-mensaje'), 'Selecciona la nueva fecha.');
    if (!hora) return mostrarMensaje($('#rep-mensaje'), 'Selecciona un horario disponible.');
    await conBotonOcupado(ev.target, async () => {
      try {
        await rpc('reprogramar_cita', { p_cita_id: c.id, p_fecha: fecha, p_hora: hora + ':00' });
        notificar('Cita reprogramada correctamente.');
        await vistaDetalleCita(cont, c.id);
      } catch (e) { mostrarMensaje($('#rep-mensaje'), e.message); }
    });
  });
}
