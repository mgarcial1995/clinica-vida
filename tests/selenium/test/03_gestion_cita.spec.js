// F11 Reprogramar · F12 Detalle (acceso ajeno) · F13 Buscar citas por fecha o estado
const assert = require('assert');
const h = require('../helpers/base');

describe('F11 / F12 / F13 · Gestión de citas del paciente', function () {
  let driver, otro, cita;
  const fecha = h.diaHabil(6);
  const fechaNueva = h.diaHabil(9);

  before(async () => {
    [driver, otro] = await Promise.all([h.crearDriver(), h.crearDriver()]);
    await Promise.all([h.iniciarSesion(driver, h.cuentas.paciente1), h.iniciarSesion(otro, h.cuentas.paciente2)]);
    cita = await h.reservarPrimerTurno(driver, fecha, 'Prueba de reprogramación');
  });
  afterEach(h.evidenciaDespuesDeCada(() => driver));
  after(async () => {
    if (cita) { try { await h.cancelarCita(driver, cita.id); } catch { /* limpieza */ } }
    await Promise.all([driver, otro].filter(Boolean).map(d => d.quit()));
  });

  it('CP-12 [F11] reprograma la cita a un turno libre de otra fecha', async () => {
    await h.ir(driver, `#/cita/${cita.id}`);
    await (await h.esperarVisible(driver, 'btn-reprogramar')).click();
    await h.fijarFecha(driver, 'rep-fecha', fechaNueva);
    const contenedor = await h.esperarVisible(driver, 'rep-contenedor-horarios');
    const turno = await driver.wait(async () => (await contenedor.findElements(h.By.css('.turno')))[0], h.ESPERA);
    const horaNueva = await turno.getAttribute('data-hora');
    await turno.click();
    await (await h.esperarVisible(driver, 'btn-confirmar-reprogramacion')).click();

    await h.esperarAtributo(driver, 'detalle-fecha', 'data-valor', fechaNueva);
    assert.strictEqual(await (await h.esperarVisible(driver, 'detalle-hora')).getText(), horaNueva);
    await h.esperarTexto(driver, 'detalle-reprogramaciones', '1 de');
    await h.esperarTexto(driver, 'historial', 'REPROGRAMADA');
  });

  it('CP-17 [F12] otro paciente no puede ver el detalle de una cita ajena', async () => {
    await h.ir(otro, `#/cita/${cita.id}`);
    await h.esperarTexto(otro, 'error-vista', 'No se encontró la cita');
    assert.strictEqual((await otro.findElements(h.porId('detalle-cita'))).length, 0);
  });

  it('CP-18 [F13] filtra "Mis citas" por estado CONFIRMADA', async () => {
    await h.ir(driver, '#/mis-citas');
    await h.esperarVisible(driver, 'form-buscar-citas');
    await h.elegirOpcion(driver, 'filtro-estado', 'CONFIRMADA');
    await (await h.esperarVisible(driver, 'btn-buscar')).click();
    await h.esperarVisible(driver, 'tabla-citas');
    const estados = await driver.findElements(h.By.css('[data-testid="fila-cita"]'));
    assert.ok(estados.length > 0);
    for (const fila of estados) assert.strictEqual(await fila.getAttribute('data-estado'), 'CONFIRMADA');
  });

  it('CP-19 [F13] filtra por rango de fechas e incluye la cita reprogramada', async () => {
    await h.ir(driver, '#/mis-citas');
    await h.fijarFecha(driver, 'filtro-desde', fechaNueva);
    await h.fijarFecha(driver, 'filtro-hasta', fechaNueva);
    await (await h.esperarVisible(driver, 'btn-buscar')).click();
    await h.esperarVisible(driver, 'tabla-citas');
    const ids = await Promise.all((await driver.findElements(h.By.css('[data-testid="fila-cita"]'))).map(f => f.getAttribute('data-id')));
    assert.ok(ids.includes(cita.id), 'La cita reprogramada debe aparecer en el rango');
  });

  it('CP-20 [F13] rechaza un rango de fechas invertido', async () => {
    await h.ir(driver, '#/mis-citas');
    await h.fijarFecha(driver, 'filtro-desde', fechaNueva);
    await h.fijarFecha(driver, 'filtro-hasta', fecha);
    await (await h.esperarVisible(driver, 'btn-buscar')).click();
    await h.esperarTexto(driver, 'buscar-mensaje', 'no puede ser posterior');
  });
});
