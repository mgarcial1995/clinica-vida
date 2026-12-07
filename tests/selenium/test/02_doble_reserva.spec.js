// F08 Prevenir doble reserva: dos pacientes en dos navegadores eligen el mismo turno.
const assert = require('assert');
const h = require('../helpers/base');

describe('F08 · Prevenir doble reserva (dos sesiones simultáneas)', function () {
  let p1, p2, idCreada;
  const fecha = h.diaHabil(5);

  before(async () => {
    [p1, p2] = await Promise.all([h.crearDriver(), h.crearDriver()]);
    await Promise.all([h.iniciarSesion(p1, h.cuentas.paciente1), h.iniciarSesion(p2, h.cuentas.paciente2)]);
  });
  afterEach(h.evidenciaDespuesDeCada(() => p2));
  after(async () => {
    if (idCreada) { try { await h.cancelarCita(p1, idCreada); } catch { /* limpieza */ } }
    await Promise.all([p1, p2].filter(Boolean).map(d => d.quit()));
  });

  it('CP-10 [F08] el segundo paciente no puede reservar el turno que el primero acaba de tomar', async () => {
    // Ambos pacientes cargan los turnos del mismo médico y fecha ANTES de que alguien reserve
    await Promise.all([h.prepararReserva(p1, fecha), h.prepararReserva(p2, fecha)]);
    const turnoP1 = await h.primerTurnoLibre(p1);
    const hora = await turnoP1.getAttribute('data-hora');
    const testid = `turno-${hora.replace(':', '')}`;
    await (await h.esperarVisible(p2, testid)).click();      // P2 deja elegido el mismo turno sin confirmar

    // P1 confirma primero
    await turnoP1.click();
    await (await h.esperarVisible(p1, 'btn-confirmar-reserva')).click();
    await h.esperarAtributo(p1, 'detalle-estado', 'data-valor', 'CONFIRMADA');
    idCreada = await (await h.esperarVisible(p1, 'detalle-cita')).getAttribute('data-id');

    // P2 confirma después con la pantalla desactualizada: el sistema debe rechazarlo
    await (await h.esperarVisible(p2, 'btn-confirmar-reserva')).click();
    const texto = await h.esperarTexto(p2, 'reserva-mensaje', 'ya fue reservado');
    assert.match(texto, /ya fue reservado/);

    // Y P2 sigue en la pantalla de reserva (no se creó una segunda cita)
    assert.strictEqual((await p2.findElements(h.porId('detalle-cita'))).length, 0);
  });
});
