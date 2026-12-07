// Acceso: iniciar sesión y crear cuenta de paciente (soporte).
import { db, mensajeError } from '../api.js';
import { $, mostrarMensaje, conBotonOcupado } from '../ui.js';
import { ir, enrutar } from '../app.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function vistaLogin(cont) {
  cont.innerHTML = `
  <section class="tarjeta tarjeta-angosta">
    <h2>Iniciar sesión</h2>
    <form id="form-login" novalidate data-testid="form-login">
      <label>Correo electrónico
        <input type="email" id="login-email" autocomplete="username" data-testid="login-email"></label>
      <label>Contraseña
        <input type="password" id="login-password" autocomplete="current-password" data-testid="login-password"></label>
      <p id="login-mensaje" class="mensaje" hidden data-testid="login-mensaje"></p>
      <button class="btn btn-primario" type="submit" data-testid="btn-login">Ingresar</button>
    </form>
    <p class="nota">¿No tienes cuenta? <a href="#/registro" data-testid="link-registro">Crear cuenta de paciente</a></p>
  </section>`;

  $('#form-login').addEventListener('submit', async ev => {
    ev.preventDefault();
    const email = $('#login-email').value.trim();
    const password = $('#login-password').value;
    const msg = $('#login-mensaje');
    if (!email || !password) return mostrarMensaje(msg, 'Ingresa tu correo y contraseña.');
    if (!EMAIL_RE.test(email)) return mostrarMensaje(msg, 'El correo no tiene un formato válido.');
    await conBotonOcupado(ev.submitter || $('[data-testid="btn-login"]'), async () => {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) return mostrarMensaje(msg, mensajeError(error));
      mostrarMensaje(msg, '');
      await enrutar();
    });
  });
}

export async function vistaRegistro(cont) {
  cont.innerHTML = `
  <section class="tarjeta tarjeta-angosta">
    <h2>Crear cuenta de paciente</h2>
    <p class="nota">Usa solo datos ficticios: este es un prototipo académico.</p>
    <form id="form-registro" novalidate data-testid="form-registro">
      <label>Nombre completo
        <input type="text" id="reg-nombre" maxlength="120" data-testid="reg-nombre"></label>
      <label>Correo electrónico
        <input type="email" id="reg-email" autocomplete="username" data-testid="reg-email"></label>
      <label>Contraseña (mínimo 8 caracteres, con letras y números)
        <input type="password" id="reg-password" autocomplete="new-password" data-testid="reg-password"></label>
      <label>Repite la contraseña
        <input type="password" id="reg-password2" autocomplete="new-password" data-testid="reg-password2"></label>
      <p id="reg-mensaje" class="mensaje" hidden data-testid="reg-mensaje"></p>
      <button class="btn btn-primario" type="submit" data-testid="btn-registrar">Crear cuenta</button>
    </form>
    <p class="nota">¿Ya tienes cuenta? <a href="#/login">Inicia sesión</a></p>
  </section>`;

  $('#form-registro').addEventListener('submit', async ev => {
    ev.preventDefault();
    const nombre = $('#reg-nombre').value.trim();
    const email = $('#reg-email').value.trim();
    const p1 = $('#reg-password').value;
    const p2 = $('#reg-password2').value;
    const msg = $('#reg-mensaje');

    if (!nombre || !email || !p1 || !p2) return mostrarMensaje(msg, 'Completa todos los campos.');
    if (nombre.length < 3) return mostrarMensaje(msg, 'El nombre debe tener al menos 3 caracteres.');
    if (!EMAIL_RE.test(email)) return mostrarMensaje(msg, 'El correo no tiene un formato válido.');
    if (p1.length < 8 || !/[A-Za-z]/.test(p1) || !/\d/.test(p1))
      return mostrarMensaje(msg, 'La contraseña debe tener al menos 8 caracteres e incluir letras y números.');
    if (p1 !== p2) return mostrarMensaje(msg, 'Las contraseñas no coinciden.');

    await conBotonOcupado(ev.submitter || $('[data-testid="btn-registrar"]'), async () => {
      const { data, error } = await db.auth.signUp({
        email, password: p1, options: { data: { nombre_completo: nombre } }
      });
      if (error) return mostrarMensaje(msg, mensajeError(error));
      // Supabase devuelve identities vacías si el correo ya existía (no revela el dato por error)
      if (data.user && data.user.identities && data.user.identities.length === 0)
        return mostrarMensaje(msg, 'Ya existe una cuenta con ese correo.');
      if (!data.session) {
        mostrarMensaje(msg, 'Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.', 'exito');
        return;
      }
      ir('#/reservar');
    });
  });
}
