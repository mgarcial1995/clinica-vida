// Utilidades de interfaz: escape de HTML, notificaciones, modal y fechas.
import { ZONA_HORARIA } from './config.js';

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Notificaciones (toast) ----------
export function notificar(mensaje, tipo = 'exito') {
  const cont = $('#notificaciones');
  const el = document.createElement('div');
  el.className = `toast toast-${tipo}`;
  el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
  el.dataset.testid = tipo === 'error' ? 'toast-error' : 'toast-exito';
  el.textContent = mensaje;
  cont.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

// Mensaje fijo dentro de un formulario (más fácil de verificar en pruebas)
export function mostrarMensaje(contenedor, mensaje, tipo = 'error') {
  if (!contenedor) return;
  contenedor.className = `mensaje mensaje-${tipo}`;
  contenedor.textContent = mensaje;
  contenedor.hidden = !mensaje;
}

// ---------- Modal de confirmación (sin window.confirm, para no bloquear Selenium) ----------
export function confirmar(titulo, texto, textoBoton = 'Confirmar') {
  return new Promise(resolve => {
    const fondo = document.createElement('div');
    fondo.className = 'modal-fondo';
    fondo.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" data-testid="modal-confirmar">
        <h3>${esc(titulo)}</h3>
        <p>${esc(texto)}</p>
        <div class="acciones">
          <button class="btn btn-secundario" data-testid="modal-cancelar">Volver</button>
          <button class="btn btn-peligro" data-testid="modal-aceptar">${esc(textoBoton)}</button>
        </div>
      </div>`;
    document.body.appendChild(fondo);
    const cerrar = v => { fondo.remove(); resolve(v); };
    $('[data-testid="modal-cancelar"]', fondo).onclick = () => cerrar(false);
    $('[data-testid="modal-aceptar"]', fondo).onclick = () => cerrar(true);
  });
}

// ---------- Botón ocupado (evita doble clic / doble envío) ----------
export async function conBotonOcupado(boton, accion) {
  const texto = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Procesando…';
  try { return await accion(); }
  finally { boton.disabled = false; boton.textContent = texto; }
}

// ---------- Fechas (siempre en hora de Lima) ----------
// Devuelve 'YYYY-MM-DD' de hoy en Lima (no usar toISOString: está en UTC)
export function hoyLima() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function sumarDias(fechaISO, dias) {
  const [a, m, d] = fechaISO.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias));
  return f.toISOString().slice(0, 10);
}

export function formatoFecha(fechaISO) {
  if (!fechaISO) return '';
  const [a, m, d] = fechaISO.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d, 12)).toLocaleDateString('es-PE', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
}

export const hhmm = t => (t || '').slice(0, 5);

export const DIAS_SEMANA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// Opciones de hora cada 30 minutos para formularios de agenda
export function opcionesHora(desde = 6, hasta = 22, seleccion = '') {
  let html = '<option value="">--:--</option>';
  for (let h = desde; h <= hasta; h++) {
    for (const m of ['00', '30']) {
      if (h === hasta && m === '30') continue;
      const v = `${String(h).padStart(2, '0')}:${m}`;
      html += `<option value="${v}" ${v === seleccion ? 'selected' : ''}>${v}</option>`;
    }
  }
  return html;
}

export function etiquetaEstado(estado) {
  return `<span class="estado estado-${esc(estado).toLowerCase()}" data-testid="estado">${esc(estado)}</span>`;
}

export function cargando(contenedor, texto = 'Cargando…') {
  contenedor.innerHTML = `<p class="cargando">${esc(texto)}</p>`;
}
