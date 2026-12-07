// F06 Consultar horarios disponibles · F07 Reservar una cita · F12 Consultar detalle · F30 (horizonte)
const assert = require('assert');
const h = require('../helpers/base');

describe('F06 / F07 / F12 / F30 · Reserva de citas (paciente)', function () {
  let driver;
  const creadas = [];
  const fecha = h.diaHabil(4);

  before(async () => {
    driver = await h.crearDriver();
    await h.iniciarSesion(driver, h.cuentas.paciente1);
  });
  afterEach(h.evidenciaDespuesDeCada(() => driver));
  after(async () => {
    for (const id of creadas) { try { await h.cancelarCita(driver, id); } catch { /* limpieza */ } }
    if (driver) await driver.quit();
  });

  it('CP-01 [F06] muestra turnos libres de un médico con disponibilidad', async () => {
    await h.prepararReserva(driver, fecha);
    await h.esperarVisible(driver, 'lista-horarios');
    const n = await h.contar(driver, '[data-testid="lista-horarios"] .turno');
    assert.ok(n > 0, 'Debe haber al menos un turno libre');
  });

  it('CP-02 [F06] médico sin disponibilidad muestra mensaje y ningún turno', async () => {
    await h.prepararReserva(driver, fecha, { especialidad: h.DATOS.especialidadSinAgenda, medico: h.DATOS.medicoSinAgenda });
    await h.esperarTexto(driver, 'sin-horarios', 'No hay horarios disponibles');
    assert.strictEqual(await h.contar(driver, '.turno'), 0);
  });

  it('CP-06 [F07] no permite confirmar sin especialidad, médico y fecha', async () => {
    await h.ir(driver, '#/reservar');
    await (await h.esperarVisible(driver, 'btn-confirmar-reserva')).click();
    await h.esperarTexto(driver, 'reserva-mensaje', 'Selecciona especialidad, médico y fecha');
  });

  it('CP-07 [F07] no permite confirmar sin elegir un turno', async () => {
    await h.prepararReserva(driver, fecha);
    await h.esperarVisible(driver, 'lista-horarios');
    await (await h.esperarVisible(driver, 'btn-confirmar-reserva')).click();
    await h.esperarTexto(driver, 'reserva-mensaje', 'Selecciona un horario disponible');
  });

  it('CP-05 [F07] reserva válida queda CONFIRMADA y CP-16 [F12] muestra su detalle', async () => {
    const cita = await h.reservarPrimerTurno(driver, fecha);
    creadas.push(cita.id);
    assert.strictEqual(await (await h.esperarVisible(driver, 'detalle-medico')).getText(), h.DATOS.medico);
    assert.strictEqual(await (await h.esperarVisible(driver, 'detalle-hora')).getText(), cita.hora);
    assert.strictEqual(await (await h.esperarVisible(driver, 'detalle-fecha')).getAttribute('data-valor'), fecha);
    await h.esperarTexto(driver, 'historial', 'CREADA');
  });

  it('CP-03 [F06] el turno reservado ya no aparece como disponible', async () => {
    const id = creadas[0];
    assert.ok(id, 'Requiere la cita creada en CP-05');
    await h.ir(driver, `#/cita/${id}`);
    const hora = await (await h.esperarVisible(driver, 'detalle-hora')).getText();
    await h.prepararReserva(driver, fecha);
    await h.esperarVisible(driver, 'lista-horarios');
    const ocupados = await h.contar(driver, `[data-testid="turno-${hora.replace(':', '')}"]`);
    assert.strictEqual(ocupados, 0, `El turno ${hora} no debería mostrarse`);
  });

  it('CP-33 [F30] rechaza una fecha posterior al horizonte máximo de reserva', async () => {
    await h.prepararReserva(driver, h.sumarDias(h.hoyLima(), 60));
    const turno = await driver.findElements(h.porId('turno-0900'));
    if (turno.length) await turno[0].click();
    await (await h.esperarVisible(driver, 'btn-confirmar-reserva')).click();
    await h.esperarTexto(driver, 'reserva-mensaje', 'Solo puedes reservar hasta');
  });
});
