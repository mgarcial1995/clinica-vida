// F16 Configurar disponibilidad · F29 Bloquear horario · F30 Parámetros configurables (administrador)
const assert = require('assert');
const h = require('../helpers/base');

describe('F16 / F29 / F30 · Administración de agenda y reglas', function () {
  let admin, paciente;
  const fechaBloqueo = h.diaHabil(12);

  before(async () => {
    [admin, paciente] = await Promise.all([h.crearDriver(), h.crearDriver()]);
    await Promise.all([h.iniciarSesion(admin, h.cuentas.admin), h.iniciarSesion(paciente, h.cuentas.paciente1)]);
  });
  afterEach(h.evidenciaDespuesDeCada(() => admin));
  after(async () => {
    // Limpieza: quitar el rango de domingo de Sofía y desbloquear el intervalo de prueba
    try {
      await h.ir(admin, '#/admin/disponibilidad');
      await h.elegirOpcion(admin, 'gestion-medico', h.DATOS.medicoSinAgenda);
      await h.esperarVisible(admin, 'seccion-disponibilidad');
      for (const b of await admin.findElements(h.porId('btn-eliminar-disponibilidad'))) {
        await b.click(); await (await h.esperarVisible(admin, 'modal-aceptar')).click();
        await admin.sleep(800); break;
      }
      await h.elegirOpcion(admin, 'gestion-medico', h.DATOS.medico);
      await h.esperarVisible(admin, 'seccion-bloqueos');
      const desbloquear = await admin.findElements(h.porId('btn-desbloquear'));
      if (desbloquear.length) await desbloquear[0].click();
      await admin.sleep(800);
    } catch { /* limpieza */ }
    await Promise.all([admin, paciente].filter(Boolean).map(d => d.quit()));
  });

  async function abrirGestion(medico) {
    await h.ir(admin, '#/admin/disponibilidad');
    await h.elegirOpcion(admin, 'gestion-medico', medico);
    await h.esperarVisible(admin, 'seccion-disponibilidad');
  }

  it('CP-22 [F16] agrega un rango de disponibilidad válido', async () => {
    await abrirGestion(h.DATOS.medicoSinAgenda);
    const antes = await h.contar(admin, '[data-testid="fila-disponibilidad"]');
    await h.elegirOpcion(admin, 'disp-dia', 'Domingo');
    await h.elegirOpcion(admin, 'disp-inicio', '09:00');
    await h.elegirOpcion(admin, 'disp-fin', '11:00');
    await (await h.esperarVisible(admin, 'btn-agregar-disponibilidad')).click();
    await admin.wait(async () => (await h.contar(admin, '[data-testid="fila-disponibilidad"]')) === antes + 1, h.ESPERA);
  });

  it('CP-23 [F16] rechaza un rango que se superpone con otro existente', async () => {
    await abrirGestion(h.DATOS.medicoSinAgenda);
    await h.elegirOpcion(admin, 'disp-dia', 'Domingo');
    await h.elegirOpcion(admin, 'disp-inicio', '10:00');
    await h.elegirOpcion(admin, 'disp-fin', '12:00');
    await (await h.esperarVisible(admin, 'btn-agregar-disponibilidad')).click();
    await h.esperarTexto(admin, 'disp-mensaje', 'se superpone');
  });

  it('CP-24 [F16] rechaza un rango con hora de fin anterior a la de inicio', async () => {
    await abrirGestion(h.DATOS.medicoSinAgenda);
    await h.elegirOpcion(admin, 'disp-dia', 'Sábado');
    await h.elegirOpcion(admin, 'disp-inicio', '15:00');
    await h.elegirOpcion(admin, 'disp-fin', '14:00');
    await (await h.esperarVisible(admin, 'btn-agregar-disponibilidad')).click();
    await h.esperarTexto(admin, 'disp-mensaje', 'posterior a la hora de inicio');
  });

  it('CP-30 [F29] bloquea un intervalo y el paciente deja de ver esos turnos', async () => {
    await abrirGestion(h.DATOS.medico);
    await h.esperarVisible(admin, 'seccion-bloqueos');
    await h.fijarFecha(admin, 'bloq-fecha', fechaBloqueo);
    await h.elegirOpcion(admin, 'bloq-inicio', '16:00');
    await h.elegirOpcion(admin, 'bloq-fin', '18:00');
    await h.escribir(admin, 'bloq-motivo', 'Reunión de staff (prueba Selenium)');
    await (await h.esperarVisible(admin, 'btn-bloquear')).click();
    await h.esperarVisible(admin, 'fila-bloqueo');

    await h.prepararReserva(paciente, fechaBloqueo);
    await h.esperarVisible(paciente, 'lista-horarios');
    for (const t of ['1600', '1630', '1700', '1730'])
      assert.strictEqual(await h.contar(paciente, `[data-testid="turno-${t}"]`), 0, `El turno ${t} debería estar bloqueado`);
  });

  it('CP-31 [F29] rechaza un bloqueo que se superpone con otro activo', async () => {
    await abrirGestion(h.DATOS.medico);
    await h.esperarVisible(admin, 'seccion-bloqueos');
    await h.fijarFecha(admin, 'bloq-fecha', fechaBloqueo);
    await h.elegirOpcion(admin, 'bloq-inicio', '17:00');
    await h.elegirOpcion(admin, 'bloq-fin', '18:00');
    await h.escribir(admin, 'bloq-motivo', 'Bloqueo superpuesto');
    await (await h.esperarVisible(admin, 'btn-bloquear')).click();
    await h.esperarTexto(admin, 'bloq-mensaje', 'se superpone');
  });

  it('CP-35 [F30] rechaza un parámetro fuera del rango permitido', async () => {
    await h.ir(admin, '#/admin/configuracion');
    const campo = await h.esperarVisible(admin, 'cfg-max_reprogramaciones');
    await campo.clear(); await campo.sendKeys('9');
    await (await h.esperarVisible(admin, 'btn-guardar-max_reprogramaciones')).click();
    await h.esperarTexto(admin, 'cfg-mensaje', 'entre 0 y 5');
  });
});
