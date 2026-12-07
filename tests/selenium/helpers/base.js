// Utilidades comunes para las pruebas Selenium de Clínica Vida.
const fs = require('fs');
const path = require('path');
// Variables: primero tests/selenium/.env (opcional), luego el .env de la raíz del proyecto
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '..', '..', '.env') });
const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const addContext = require('mochawesome/addContext');

const BASE_URL = (process.env.BASE_URL || 'http://localhost:5500/').replace(/#.*$/, '');
const ESPERA = 15000;
const DIR_CAPTURAS = path.join(__dirname, '..', 'reportes', 'capturas');

const cuentas = {
  paciente1: { email: process.env.PACIENTE1_EMAIL, password: process.env.PACIENTE1_PASSWORD },
  paciente2: { email: process.env.PACIENTE2_EMAIL, password: process.env.PACIENTE2_PASSWORD },
  admin:     { email: process.env.ADMIN_EMAIL,     password: process.env.ADMIN_PASSWORD },
};

// Datos semilla usados por las pruebas (ver supabase/04_semilla.sql)
const DATOS = {
  especialidad: 'Medicina general',
  medico: 'Dra. Ana Pérez Salas',         // lunes a viernes 08-12 y 14-18
  medicoSinAgenda: 'Dra. Sofía Vargas León',
  especialidadSinAgenda: 'Dermatología',
};

async function crearDriver() {
  const opciones = new chrome.Options().addArguments('--window-size=1366,900', '--lang=es-PE');
  if (process.env.HEADLESS !== 'false') opciones.addArguments('--headless=new');
  // Argumentos extra opcionales (p. ej. CHROME_ARGS=--no-sandbox en entornos Linux/CI)
  if (process.env.CHROME_ARGS) opciones.addArguments(...process.env.CHROME_ARGS.split(' ').filter(Boolean));
  const builder = new Builder().forBrowser('chrome').setChromeOptions(opciones);
  // Opcional: argumentos para chromedriver (p. ej. CHROMEDRIVER_ARGS=--disable-build-check)
  if (process.env.CHROMEDRIVER_ARGS)
    builder.setChromeService(new chrome.ServiceBuilder().addArguments(...process.env.CHROMEDRIVER_ARGS.split(' ').filter(Boolean)));
  return builder.build();
}

const porId = id => By.css(`[data-testid="${id}"]`);

async function esperarVisible(driver, id, timeout = ESPERA) {
  const el = await driver.wait(until.elementLocated(porId(id)), timeout, `No apareció [${id}]`);
  await driver.wait(until.elementIsVisible(el), timeout, `[${id}] no se hizo visible`);
  return el;
}

async function esperarTexto(driver, id, fragmento, timeout = ESPERA) {
  const el = await esperarVisible(driver, id, timeout);
  await driver.wait(async () => (await el.getText()).includes(fragmento), timeout,
    `[${id}] no contiene "${fragmento}"`);
  return el.getText();
}

async function esperarAtributo(driver, id, atributo, valor, timeout = ESPERA) {
  await driver.wait(async () => {
    const els = await driver.findElements(porId(id));
    return els.length && (await els[0].getAttribute(atributo)) === valor;
  }, timeout, `[${id}] no tiene ${atributo}="${valor}"`);
}

async function contar(driver, selectorCss) {
  return (await driver.findElements(By.css(selectorCss))).length;
}

async function escribir(driver, id, texto) {
  const el = await esperarVisible(driver, id);
  await el.clear();
  await el.sendKeys(texto);
}

// Los <input type="date"> dependen del idioma del navegador al escribir con sendKeys
// (dd/mm/aaaa vs mm/dd/aaaa). Para que la prueba sea estable se asigna el valor ISO
// directamente y se dispara el evento change, igual que lo haría el control.
async function fijarFecha(driver, id, fechaISO) {
  const el = await esperarVisible(driver, id);
  await driver.executeScript(
    "arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('change', { bubbles: true }));",
    el, fechaISO);
}

async function elegirOpcion(driver, id, textoParcial) {
  const select = await esperarVisible(driver, id);
  await driver.wait(async () => {
    for (const op of await select.findElements(By.css('option'))) {
      if ((await op.getText()).includes(textoParcial)) { await op.click(); return true; }
    }
    return false;
  }, ESPERA, `No se encontró la opción "${textoParcial}" en [${id}]`);
}

// Navega a una ruta de la app. Si ya se está en esa misma URL, driver.get() no recarga
// la página (solo cambia el hash), así que se fuerza un refresh para partir de un estado limpio.
async function ir(driver, ruta) {
  const destino = `${BASE_URL}${ruta}`;
  if ((await driver.getCurrentUrl()) === destino) await driver.navigate().refresh();
  else await driver.get(destino);
}

async function iniciarSesion(driver, cuenta) {
  if (!cuenta.email || !cuenta.password) throw new Error('Faltan las cuentas de prueba (PACIENTE1_..., ADMIN_...) en el .env de la raíz');
  await ir(driver, '#/login');
  // Si quedó una sesión abierta, se cierra primero
  if ((await driver.findElements(porId('btn-cerrar-sesion'))).length) {
    await (await esperarVisible(driver, 'btn-cerrar-sesion')).click();
    await esperarVisible(driver, 'form-login');
  }
  await escribir(driver, 'login-email', cuenta.email);
  await escribir(driver, 'login-password', cuenta.password);
  await (await esperarVisible(driver, 'btn-login')).click();
  await esperarVisible(driver, 'btn-cerrar-sesion');
}

// ---- Fechas en hora de Lima ----
function hoyLima() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function sumarDias(iso, n) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}
// Día hábil (lun-vie) a partir de "minDias" días desde hoy (evita la regla de 24 h)
function diaHabil(minDias) {
  let f = sumarDias(hoyLima(), minDias);
  while ([0, 6].includes(new Date(f + 'T12:00:00Z').getUTCDay())) f = sumarDias(f, 1);
  return f;
}

// ---- Flujo de reserva reutilizable ----
async function prepararReserva(driver, fecha, { especialidad = DATOS.especialidad, medico = DATOS.medico } = {}) {
  await ir(driver, '#/reservar');
  await elegirOpcion(driver, 'sel-especialidad', especialidad);
  await driver.wait(async () => (await driver.findElement(porId('sel-medico'))).isEnabled(), ESPERA);
  await elegirOpcion(driver, 'sel-medico', medico);
  await fijarFecha(driver, 'inp-fecha', fecha);
}

async function primerTurnoLibre(driver, contenedor = 'lista-horarios') {
  const lista = await esperarVisible(driver, contenedor);
  const turnos = await lista.findElements(By.css('.turno'));
  if (!turnos.length) throw new Error('No hay turnos libres para la fecha de prueba');
  return turnos[0];
}

// Reserva y devuelve { id, fecha, hora } leyendo el detalle
async function reservarPrimerTurno(driver, fecha, motivo = 'Prueba automatizada Selenium') {
  await prepararReserva(driver, fecha);
  const turno = await primerTurnoLibre(driver);
  const hora = await turno.getAttribute('data-hora');
  await turno.click();
  await escribir(driver, 'inp-motivo', motivo);
  await (await esperarVisible(driver, 'btn-confirmar-reserva')).click();
  await esperarAtributo(driver, 'detalle-estado', 'data-valor', 'CONFIRMADA');
  const id = await (await esperarVisible(driver, 'detalle-cita')).getAttribute('data-id');
  return { id, fecha, hora };
}

// Cancela una cita (limpieza de datos al final de las pruebas)
async function cancelarCita(driver, id) {
  await ir(driver, `#/cita/${id}`);
  const botones = await driver.findElements(porId('btn-cancelar-cita'));
  if (!botones.length) return;
  await botones[0].click();
  await (await esperarVisible(driver, 'modal-aceptar')).click();
  await esperarAtributo(driver, 'detalle-estado', 'data-valor', 'CANCELADA');
}

// ---- Evidencia: captura de pantalla adjunta al reporte mochawesome ----
async function capturar(contexto, driver, nombre) {
  fs.mkdirSync(DIR_CAPTURAS, { recursive: true });
  const limpio = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_');
  const archivo = `${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}_${limpio.slice(0, 90)}.png`;
  fs.writeFileSync(path.join(DIR_CAPTURAS, archivo), await driver.takeScreenshot(), 'base64');
  addContext(contexto, { title: 'Evidencia', value: `capturas/${archivo}` });
}

// Hook común: captura al final de cada prueba (pase o falle)
function evidenciaDespuesDeCada(getDriver) {
  return async function () {
    const driver = getDriver();
    if (!driver) return;
    const estado = this.currentTest.state === 'passed' ? 'OK' : 'FALLO';
    try { await capturar(this, driver, `${estado}_${this.currentTest.fullTitle()}`); } catch { /* sin captura */ }
  };
}

module.exports = {
  BASE_URL, ESPERA, cuentas, DATOS, By, until,
  crearDriver, porId, esperarVisible, esperarTexto, esperarAtributo, contar, escribir, fijarFecha,
  elegirOpcion, ir, iniciarSesion, hoyLima, sumarDias, diaHabil,
  prepararReserva, primerTurnoLibre, reservarPrimerTurno, cancelarCita, capturar, evidenciaDespuesDeCada,
};
