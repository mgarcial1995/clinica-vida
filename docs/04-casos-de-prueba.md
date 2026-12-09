# Casos de prueba

Plantilla: Anexo E. Entorno oficial: Supabase real + app. Los casos automatizados se ejecutaron el 2026-12-08 (primera corrida); los manuales siguen **No ejecutado**.
Al ejecutar, completar *Resultado obtenido*, *Estado*, *Fecha/ejecutor* y *Evidencia*. No marcar como ejecutado lo que solo se diseñó.

- **Auto (Selenium):** archivo y caso en `tests/selenium/test/`.
- **Caja blanca (SQL):** aserción equivalente en `supabase/pruebas/pruebas_reglas.sql`.

**Resumen de diseño:** 36 casos · 20 automatizados con Selenium · Positiva: 12 · Negativa: 14 · Validación: 10

## Índice

| ID | RF | F | Tipo | Objetivo | Selenium | SQL | Estado |
|----|----|---|------|----------|----------|-----|--------|
| CP-01 | RF01 | F06 | Positiva | Mostrar turnos libres de un médico con disponibilidad | ✔ | SQL-02 | Aprobado |
| CP-02 | RF01 | F06 | Negativa | Médico sin disponibilidad no ofrece turnos | ✔ | SQL-03 | Aprobado |
| CP-03 | RF01 | F06 | Positiva | Un turno reservado deja de aparecer como disponible | ✔ | SQL-09 | Aprobado |
| CP-04 | RF01 | F06 | Validación | No consultar fechas pasadas ni fuera del horizonte | — | SQL-06, SQL-07 | No ejecutado |
| CP-05 | RF02 | F07 | Positiva | Reservar una cita válida | ✔ | SQL-08 | Aprobado |
| CP-06 | RF02 | F07 | Validación | No confirmar sin especialidad, médico y fecha | ✔ | — | Aprobado |
| CP-07 | RF02 | F07 | Validación | No confirmar sin elegir turno | ✔ | — | Aprobado |
| CP-08 | RF02 | F07 | Validación | Limitar el motivo a 300 caracteres | — | SQL-13 | No ejecutado |
| CP-09 | RF02 | F07 | Negativa | Un paciente no puede tener dos citas a la misma hora | — | SQL-14 | No ejecutado |
| CP-10 | RF03 | F08 | Negativa | Rechazar el mismo turno reservado por otro paciente al mismo tiempo | ✔ | SQL-15 | Aprobado |
| CP-11 | RF03 | F08 | Negativa (caja blanca) | El índice único impide duplicados aun sin pasar por la función | — | SQL-16 | No ejecutado |
| CP-12 | RF04 | F11 | Positiva | Reprogramar a un turno libre de otra fecha | ✔ | SQL-26, SQL-27 | Aprobado |
| CP-13 | RF04 | F11 | Negativa | No reprogramar a un turno ocupado | — | SQL-29 | No ejecutado |
| CP-14 | RF04 | F11 | Validación | No reprogramar con menos de 24 h | — | SQL-32, SQL-33 | No ejecutado |
| CP-15 | RF04 | F11 | Validación | No superar el máximo de reprogramaciones | — | SQL-30 | No ejecutado |
| CP-16 | RF05 | F12 | Positiva | Ver el detalle completo de una cita propia | ✔ | SQL-21, SQL-22 | Aprobado |
| CP-17 | RF05 | F12 | Negativa (seguridad) | Otro paciente no puede ver una cita ajena | ✔ | SQL-23, SQL-24 | Aprobado |
| CP-18 | RF06 | F13 | Positiva | Filtrar por estado | ✔ | SQL-36 | Aprobado |
| CP-19 | RF06 | F13 | Positiva | Filtrar por rango de fechas | ✔ | — | Aprobado |
| CP-20 | RF06 | F13 | Validación | Rechazar rango invertido | ✔ | SQL-38 | Fallido |
| CP-21 | RF06 | F13 | Negativa | Búsqueda sin resultados | — | — | No ejecutado |
| CP-22 | RF07 | F16 | Positiva | Agregar un rango de disponibilidad | ✔ | SQL-44 | Bloqueado |
| CP-23 | RF07 | F16 | Negativa | Rechazar rango superpuesto | ✔ | SQL-45 | Bloqueado |
| CP-24 | RF07 | F16 | Validación | Rechazar hora fin ≤ inicio | ✔ | SQL-46 | Bloqueado |
| CP-25 | RF07 | F16 | Positiva | Una excepción de día completo elimina los turnos de ese día | — | SQL-47 | No ejecutado |
| CP-26 | RF07 | F16 | Negativa | No eliminar un rango ni crear excepción si hay citas confirmadas | — | SQL-48, SQL-61 | No ejecutado |
| CP-27 | RF08 | F17 | Positiva | El médico ve su agenda del día | — | SQL-41 | No ejecutado |
| CP-28 | RF08 | F17 | Negativa | Día sin citas | — | — | No ejecutado |
| CP-29 | RF08 | F17 | Negativa (seguridad) | Un paciente no accede a la agenda | — | SQL-42 | No ejecutado |
| CP-30 | RF09 | F29 | Positiva | Bloquear un intervalo y verificar que no se ofrece | ✔ | SQL-51, SQL-52 | Bloqueado |
| CP-31 | RF09 | F29 | Negativa | Rechazar bloqueo superpuesto | ✔ | SQL-53 | Bloqueado |
| CP-32 | RF09 | F29 | Negativa | No bloquear sobre citas confirmadas | — | SQL-54 | No ejecutado |
| CP-33 | RF10 | F30 | Validación | Rechazar reservas más allá del horizonte | ✔ | SQL-19 | Aprobado |
| CP-34 | RF10 | F30 | Negativa | No cancelar con menos de 24 h | — | SQL-31 | No ejecutado |
| CP-35 | RF10 | F30 | Validación | Rechazar parámetros fuera de rango | ✔ | SQL-56 | Bloqueado |
| CP-36 | RF10 | F30 | Positiva | Un cambio de parámetro se aplica de inmediato | — | SQL-20, SQL-60 | No ejecutado |

## Resumen de ejecución (completar)

| Funcionalidad | Casos | Aprobados | Fallidos | Bloqueados | No ejecutados |
|---------------|-------|-----------|----------|------------|---------------|
| F06 Consultar horarios disponibles | 4 | 3 | 0 | 0 | 1 |
| F07 Reservar una cita | 5 | 3 | 0 | 0 | 2 |
| F08 Prevenir doble reserva | 2 | 1 | 0 | 0 | 1 |
| F11 Reprogramar una cita | 4 | 1 | 0 | 0 | 3 |
| F12 Consultar detalle de una cita | 2 | 2 | 0 | 0 | 0 |
| F13 Buscar citas por fecha o estado | 4 | 2 | 1 | 0 | 1 |
| F16 Configurar disponibilidad del médico | 5 | 0 | 0 | 3 | 2 |
| F17 Consultar agenda diaria del médico | 3 | 0 | 0 | 0 | 3 |
| F29 Bloquear horario no disponible | 3 | 0 | 0 | 2 | 1 |
| F30 Validar reglas de anticipación y cancelación | 4 | 1 | 0 | 1 | 2 |
| **Total** | **36** | **13** | **1** | **6** | **16** |

Primera corrida Selenium (2026-12-08 20:16–20:17, 62 s): 19 pruebas registradas → 12 aprobadas, 1 fallida (CP-20), 6 no ejecutadas por fallo en la preparación de la suite de administración. Las 12 pruebas aprobadas cubren 13 casos (CP-05 incluye CP-16).

## Detalle de casos

### F06 · Consultar horarios disponibles (RF01)

#### CP-01 — Mostrar turnos libres de un médico con disponibilidad

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-01 · RF01 · F06 |
| Tipo | Positiva |
| Objetivo | Mostrar turnos libres de un médico con disponibilidad |
| Precondiciones | Paciente con sesión iniciada. |
| Datos de entrada | Medicina general · Dra. Ana Pérez Salas · próximo día hábil a ≥ 4 días |
| Pasos | 1) Ir a Reservar cita. 2) Elegir especialidad y médico. 3) Elegir la fecha. |
| Resultado esperado | Se muestra la lista de turnos de 30 min (16 si no hay citas ni bloqueos ese día). |
| Automatización | Selenium: `01_reserva · CP-01` · SQL: SQL-02 |
| Resultado obtenido | Se mostró la lista de turnos libres (2,5 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-02 — Médico sin disponibilidad no ofrece turnos

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-02 · RF01 · F06 |
| Tipo | Negativa |
| Objetivo | Médico sin disponibilidad no ofrece turnos |
| Precondiciones | Paciente con sesión iniciada. |
| Datos de entrada | Dermatología · Dra. Sofía Vargas León · día hábil futuro |
| Pasos | 1) Elegir Dermatología y la Dra. Sofía. 2) Elegir fecha. |
| Resultado esperado | Mensaje "No hay horarios disponibles para esa fecha" y ningún turno. |
| Automatización | Selenium: `01_reserva · CP-02` · SQL: SQL-03 |
| Resultado obtenido | Mensaje "No hay horarios disponibles" y 0 turnos (2,0 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-03 — Un turno reservado deja de aparecer como disponible

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-03 · RF01 · F06 |
| Tipo | Positiva |
| Objetivo | Un turno reservado deja de aparecer como disponible |
| Precondiciones | Existe una cita confirmada (CP-05). |
| Datos de entrada | Mismo médico y fecha de CP-05 |
| Pasos | 1) Volver a Reservar cita. 2) Elegir el mismo médico y fecha. |
| Resultado esperado | El turno de la cita de CP-05 no aparece en la lista. |
| Automatización | Selenium: `01_reserva · CP-03` · SQL: SQL-09 |
| Resultado obtenido | El turno reservado en CP-05 ya no apareció en la lista (2,7 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-04 — No consultar fechas pasadas ni fuera del horizonte

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-04 · RF01 · F06 |
| Tipo | Validación |
| Objetivo | No consultar fechas pasadas ni fuera del horizonte |
| Precondiciones | Paciente con sesión iniciada. |
| Datos de entrada | Fecha = ayer; fecha = hoy + 31 días (se puede forzar escribiéndola) |
| Pasos | 1) Elegir médico. 2) Ingresar fecha de ayer. 3) Ingresar hoy + 31. |
| Resultado esperado | El selector no permite elegirlas; si se fuerzan, se muestra "La fecha seleccionada ya pasó" / "Solo puedes consultar hasta 30 días". |
| Automatización | Manual · SQL: SQL-06, SQL-07 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-04.png o reporte Selenium] |

### F07 · Reservar una cita (RF02)

#### CP-05 — Reservar una cita válida

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-05 · RF02 · F07 |
| Tipo | Positiva |
| Objetivo | Reservar una cita válida |
| Precondiciones | Paciente con sesión iniciada; turno libre. |
| Datos de entrada | Medicina general · Dra. Ana · día hábil a ≥ 4 días · primer turno libre · motivo "Control general" |
| Pasos | 1) Elegir especialidad, médico y fecha. 2) Elegir un turno. 3) Escribir el motivo. 4) Confirmar reserva. |
| Resultado esperado | Mensaje "Cita reservada correctamente"; detalle con estado CONFIRMADA, médico, fecha y hora elegidos; historial "CREADA". |
| Automatización | Selenium: `01_reserva · CP-05` · SQL: SQL-08 |
| Resultado obtenido | Cita CONFIRMADA; detalle con médico, fecha, hora e historial CREADA (3,7 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-06 — No confirmar sin especialidad, médico y fecha

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-06 · RF02 · F07 |
| Tipo | Validación |
| Objetivo | No confirmar sin especialidad, médico y fecha |
| Precondiciones | Paciente en Reservar cita. |
| Datos de entrada | Formulario vacío |
| Pasos | 1) Pulsar Confirmar reserva sin llenar nada. |
| Resultado esperado | Mensaje "Selecciona especialidad, médico y fecha"; no se crea cita. |
| Automatización | Selenium: `01_reserva · CP-06` |
| Resultado obtenido | Mensaje "Selecciona especialidad, médico y fecha"; no se creó cita (0,8 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-07 — No confirmar sin elegir turno

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-07 · RF02 · F07 |
| Tipo | Validación |
| Objetivo | No confirmar sin elegir turno |
| Precondiciones | Paciente en Reservar cita. |
| Datos de entrada | Especialidad, médico y fecha válidos; sin turno |
| Pasos | 1) Elegir especialidad, médico y fecha. 2) Confirmar sin elegir turno. |
| Resultado esperado | Mensaje "Selecciona un horario disponible"; no se crea cita. |
| Automatización | Selenium: `01_reserva · CP-07` |
| Resultado obtenido | Mensaje "Selecciona un horario disponible"; no se creó cita (2,0 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-08 — Limitar el motivo a 300 caracteres

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-08 · RF02 · F07 |
| Tipo | Validación |
| Objetivo | Limitar el motivo a 300 caracteres |
| Precondiciones | Paciente en Reservar cita. |
| Datos de entrada | Texto de 350 caracteres |
| Pasos | 1) Pegar el texto en Motivo. |
| Resultado esperado | El campo solo acepta 300 caracteres; la función rechaza > 300 ("no puede superar 300 caracteres"). |
| Automatización | Manual · SQL: SQL-13 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-08.png o reporte Selenium] |

#### CP-09 — Un paciente no puede tener dos citas a la misma hora

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-09 · RF02 · F07 |
| Tipo | Negativa |
| Objetivo | Un paciente no puede tener dos citas a la misma hora |
| Precondiciones | Paciente con una cita confirmada (p. ej., lunes 09:00 con la Dra. Ana). |
| Datos de entrada | Mismo día y hora con el Dr. Luis Ramírez |
| Pasos | 1) Reservar con el Dr. Luis el mismo día a la misma hora. |
| Resultado esperado | Mensaje "Ya tienes otra cita activa en esa misma fecha y hora"; no se crea. |
| Automatización | Manual · SQL: SQL-14 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-09.png o reporte Selenium] |

### F08 · Prevenir doble reserva (RF03)

#### CP-10 — Rechazar el mismo turno reservado por otro paciente al mismo tiempo

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-10 · RF03 · F08 |
| Tipo | Negativa |
| Objetivo | Rechazar el mismo turno reservado por otro paciente al mismo tiempo |
| Precondiciones | Dos pacientes con sesión en dos navegadores. |
| Datos de entrada | Mismo médico, fecha y turno |
| Pasos | 1) Ambos cargan los turnos. 2) Ambos eligen el mismo turno. 3) Paciente 1 confirma. 4) Paciente 2 confirma. |
| Resultado esperado | Paciente 1: cita CONFIRMADA. Paciente 2: mensaje "Ese horario ya fue reservado"; solo existe una cita. |
| Automatización | Selenium: `02_doble_reserva · CP-10` · SQL: SQL-15 |
| Resultado obtenido | Paciente 1: CONFIRMADA. Paciente 2: "Ese horario ya fue reservado"; sin segunda cita (4,9 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-11 — El índice único impide duplicados aun sin pasar por la función

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-11 · RF03 · F08 |
| Tipo | Negativa (caja blanca) |
| Objetivo | El índice único impide duplicados aun sin pasar por la función |
| Precondiciones | Acceso al SQL Editor. |
| Datos de entrada | INSERT directo de una cita duplicada |
| Pasos | 1) Ejecutar pruebas_reglas.sql. |
| Resultado esperado | Error de clave duplicada en citas_turno_unico_activo (SQL-16 OK). |
| Automatización | Manual · SQL: SQL-16 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-11.png o reporte Selenium] |

### F11 · Reprogramar una cita (RF04)

#### CP-12 — Reprogramar a un turno libre de otra fecha

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-12 · RF04 · F11 |
| Tipo | Positiva |
| Objetivo | Reprogramar a un turno libre de otra fecha |
| Precondiciones | Cita propia CONFIRMADA a más de 24 h, 0 reprogramaciones. |
| Datos de entrada | Nueva fecha: día hábil posterior · primer turno libre |
| Pasos | 1) Abrir detalle. 2) Reprogramar. 3) Elegir fecha y turno. 4) Confirmar. |
| Resultado esperado | Mensaje "Cita reprogramada correctamente"; nueva fecha/hora; "1 de 2"; historial REPROGRAMADA. |
| Automatización | Selenium: `03_gestion_cita · CP-12` · SQL: SQL-26, SQL-27 |
| Resultado obtenido | Nueva fecha/hora, contador "1 de 2" e historial REPROGRAMADA (1,5 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-13 — No reprogramar a un turno ocupado

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-13 · RF04 · F11 |
| Tipo | Negativa |
| Objetivo | No reprogramar a un turno ocupado |
| Precondiciones | Cita propia CONFIRMADA; otro paciente tiene el turno destino. |
| Datos de entrada | Turno destino ocupado (se fuerza con dos sesiones, como en CP-10) |
| Pasos | 1) Cargar turnos de reprogramación. 2) Otro paciente reserva ese turno. 3) Confirmar la reprogramación. |
| Resultado esperado | Mensaje "Ese horario ya fue reservado"; la cita conserva su fecha y hora. |
| Automatización | Manual · SQL: SQL-29 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-13.png o reporte Selenium] |

#### CP-14 — No reprogramar con menos de 24 h

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-14 · RF04 · F11 |
| Tipo | Validación |
| Objetivo | No reprogramar con menos de 24 h |
| Precondiciones | Cita propia que empieza en menos de 24 h (reservar para mañana). |
| Datos de entrada | — |
| Pasos | 1) Abrir el detalle de esa cita. |
| Resultado esperado | No aparecen los botones Reprogramar ni Cancelar; aviso "ya no puede cancelarse ni reprogramarse". |
| Automatización | Manual · SQL: SQL-32, SQL-33 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-14.png o reporte Selenium] |

#### CP-15 — No superar el máximo de reprogramaciones

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-15 · RF04 · F11 |
| Tipo | Validación |
| Objetivo | No superar el máximo de reprogramaciones |
| Precondiciones | Cita reprogramada 2 veces. |
| Datos de entrada | — |
| Pasos | 1) Reprogramar la cita por 2.ª vez. 2) Volver al detalle. |
| Resultado esperado | No aparece Reprogramar; aviso "alcanzó el máximo de 2 reprogramaciones". |
| Automatización | Manual · SQL: SQL-30 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-15.png o reporte Selenium] |

### F12 · Consultar detalle de una cita (RF05)

#### CP-16 — Ver el detalle completo de una cita propia

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-16 · RF05 · F12 |
| Tipo | Positiva |
| Objetivo | Ver el detalle completo de una cita propia |
| Precondiciones | Cita creada en CP-05. |
| Datos de entrada | — |
| Pasos | 1) Mis citas → Ver detalle. |
| Resultado esperado | Se muestran fecha, hora, médico, especialidad, estado, motivo, reprogramaciones, código e historial. |
| Automatización | Selenium: `01_reserva · CP-05` · SQL: SQL-21, SQL-22 |
| Resultado obtenido | Verificado dentro de la prueba de CP-05: datos completos e historial (3,7 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-17 — Otro paciente no puede ver una cita ajena

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-17 · RF05 · F12 |
| Tipo | Negativa (seguridad) |
| Objetivo | Otro paciente no puede ver una cita ajena |
| Precondiciones | Cita del paciente 1; sesión del paciente 2. |
| Datos de entrada | URL #/cita/<id de la cita del paciente 1> |
| Pasos | 1) Como paciente 2, abrir la URL. |
| Resultado esperado | Mensaje "No se encontró la cita"; no se muestra ningún dato. |
| Automatización | Selenium: `03_gestion_cita · CP-17` · SQL: SQL-23, SQL-24 |
| Resultado obtenido | "No se encontró la cita"; no se mostró ningún dato (0,7 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

### F13 · Buscar citas por fecha o estado (RF06)

#### CP-18 — Filtrar por estado

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-18 · RF06 · F13 |
| Tipo | Positiva |
| Objetivo | Filtrar por estado |
| Precondiciones | Paciente con citas confirmadas y canceladas. |
| Datos de entrada | Estado = CONFIRMADA |
| Pasos | 1) Mis citas. 2) Elegir estado. 3) Buscar. |
| Resultado esperado | Solo filas con estado CONFIRMADA y el total. |
| Automatización | Selenium: `03_gestion_cita · CP-18` · SQL: SQL-36 |
| Resultado obtenido | Todas las filas con estado CONFIRMADA (0,9 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-19 — Filtrar por rango de fechas

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-19 · RF06 · F13 |
| Tipo | Positiva |
| Objetivo | Filtrar por rango de fechas |
| Precondiciones | Paciente con citas en distintas fechas. |
| Datos de entrada | Desde = Hasta = fecha de una cita |
| Pasos | 1) Ingresar el rango. 2) Buscar. |
| Resultado esperado | Aparece la cita de esa fecha y ninguna fuera del rango. |
| Automatización | Selenium: `03_gestion_cita · CP-19` |
| Resultado obtenido | La cita reprogramada apareció en el rango (0,7 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-20 — Rechazar rango invertido

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-20 · RF06 · F13 |
| Tipo | Validación |
| Objetivo | Rechazar rango invertido |
| Precondiciones | Paciente en Mis citas. |
| Datos de entrada | Desde > Hasta |
| Pasos | 1) Ingresar desde posterior a hasta. 2) Buscar. |
| Resultado esperado | Mensaje "La fecha desde no puede ser posterior a la fecha hasta". |
| Automatización | Selenium: `03_gestion_cita · CP-20` · SQL: SQL-38 |
| Resultado obtenido | El mensaje no apareció en 15 s: la página se recargó al pulsar Buscar antes de terminar la carga inicial. Defecto DEF-08 (corregido en v0.2.1; pendiente re-ejecución). |
| Estado | Fallido |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-21 — Búsqueda sin resultados

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-21 · RF06 · F13 |
| Tipo | Negativa |
| Objetivo | Búsqueda sin resultados |
| Precondiciones | Paciente en Mis citas. |
| Datos de entrada | Rango de fechas sin citas |
| Pasos | 1) Ingresar el rango. 2) Buscar. |
| Resultado esperado | Mensaje "No se encontraron citas con esos criterios". |
| Automatización | Manual |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-21.png o reporte Selenium] |

### F16 · Configurar disponibilidad del médico (RF07)

#### CP-22 — Agregar un rango de disponibilidad

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-22 · RF07 · F16 |
| Tipo | Positiva |
| Objetivo | Agregar un rango de disponibilidad |
| Precondiciones | Admin con sesión; Dra. Sofía sin rangos el domingo. |
| Datos de entrada | Domingo 09:00–11:00 |
| Pasos | 1) Disponibilidad y bloqueos. 2) Elegir a la Dra. Sofía. 3) Llenar y Agregar rango. |
| Resultado esperado | El rango aparece en la tabla; un paciente ve 4 turnos ese domingo. |
| Automatización | Selenium: `04_agenda_admin · CP-22` · SQL: SQL-44 |
| Resultado obtenido | No se ejecutó: falló la preparación (before) de la suite de administración. Causa probable: la cuenta admin aún no podía iniciar sesión (se corrigió el 2026-12-08 21:17). No es un defecto del sistema. Ver L-06. |
| Estado | Bloqueado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-23 — Rechazar rango superpuesto

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-23 · RF07 · F16 |
| Tipo | Negativa |
| Objetivo | Rechazar rango superpuesto |
| Precondiciones | Rango domingo 09:00–11:00 existente. |
| Datos de entrada | Domingo 10:00–12:00 |
| Pasos | 1) Agregar el rango. |
| Resultado esperado | Mensaje "El rango se superpone con otro ya registrado (09:00 – 11:00)". |
| Automatización | Selenium: `04_agenda_admin · CP-23` · SQL: SQL-45 |
| Resultado obtenido | Ídem CP-22. |
| Estado | Bloqueado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-24 — Rechazar hora fin ≤ inicio

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-24 · RF07 · F16 |
| Tipo | Validación |
| Objetivo | Rechazar hora fin ≤ inicio |
| Precondiciones | Admin en la gestión de un médico. |
| Datos de entrada | Sábado 15:00–14:00 |
| Pasos | 1) Agregar el rango. |
| Resultado esperado | Mensaje "La hora de fin debe ser posterior a la hora de inicio". |
| Automatización | Selenium: `04_agenda_admin · CP-24` · SQL: SQL-46 |
| Resultado obtenido | Ídem CP-22. |
| Estado | Bloqueado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-25 — Una excepción de día completo elimina los turnos de ese día

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-25 · RF07 · F16 |
| Tipo | Positiva |
| Objetivo | Una excepción de día completo elimina los turnos de ese día |
| Precondiciones | Médico con disponibilidad ese día y sin citas. |
| Datos de entrada | Fecha futura · motivo "Capacitación" |
| Pasos | 1) Registrar excepción. 2) Como paciente, consultar ese día. |
| Resultado esperado | La excepción aparece en la lista; el paciente ve "No hay horarios disponibles". |
| Automatización | Manual · SQL: SQL-47 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-25.png o reporte Selenium] |

#### CP-26 — No eliminar un rango ni crear excepción si hay citas confirmadas

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-26 · RF07 · F16 |
| Tipo | Negativa |
| Objetivo | No eliminar un rango ni crear excepción si hay citas confirmadas |
| Precondiciones | Médico con cita confirmada futura en el rango/día. |
| Datos de entrada | — |
| Pasos | 1) Intentar Eliminar el rango. 2) Intentar excepción en ese día. |
| Resultado esperado | Mensajes "No se puede eliminar: hay N cita(s)..." y "No se puede registrar la excepción...". |
| Automatización | Manual · SQL: SQL-48, SQL-61 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-26.png o reporte Selenium] |

### F17 · Consultar agenda diaria del médico (RF08)

#### CP-27 — El médico ve su agenda del día

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-27 · RF08 · F17 |
| Tipo | Positiva |
| Objetivo | El médico ve su agenda del día |
| Precondiciones | Cuenta médico vinculada a la Dra. Ana; citas en la fecha. |
| Datos de entrada | Fecha con citas |
| Pasos | 1) Ingresar como médico. 2) Mi agenda. 3) Elegir la fecha. |
| Resultado esperado | Tabla con las citas no canceladas ordenadas por hora y el total. |
| Automatización | Manual · SQL: SQL-41 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-27.png o reporte Selenium] |

#### CP-28 — Día sin citas

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-28 · RF08 · F17 |
| Tipo | Negativa |
| Objetivo | Día sin citas |
| Precondiciones | Médico con sesión. |
| Datos de entrada | Fecha sin citas |
| Pasos | 1) Elegir la fecha. |
| Resultado esperado | Mensaje "No hay citas asignadas para ...". |
| Automatización | Manual |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-28.png o reporte Selenium] |

#### CP-29 — Un paciente no accede a la agenda

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-29 · RF08 · F17 |
| Tipo | Negativa (seguridad) |
| Objetivo | Un paciente no accede a la agenda |
| Precondiciones | Paciente con sesión. |
| Datos de entrada | URL #/agenda |
| Pasos | 1) Abrir la URL. |
| Resultado esperado | Aviso "No tienes acceso a esa sección" y redirección a Reservar cita. |
| Automatización | Manual · SQL: SQL-42 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-29.png o reporte Selenium] |

### F29 · Bloquear horario no disponible (RF09)

#### CP-30 — Bloquear un intervalo y verificar que no se ofrece

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-30 · RF09 · F29 |
| Tipo | Positiva |
| Objetivo | Bloquear un intervalo y verificar que no se ofrece |
| Precondiciones | Admin y paciente con sesión; Dra. Ana sin citas 16:00–18:00 ese día. |
| Datos de entrada | Día hábil a ≥ 12 días · 16:00–18:00 · "Reunión de staff" |
| Pasos | 1) Admin bloquea. 2) Paciente consulta ese día. |
| Resultado esperado | Bloqueo listado; el paciente no ve 16:00, 16:30, 17:00 ni 17:30. |
| Automatización | Selenium: `04_agenda_admin · CP-30` · SQL: SQL-51, SQL-52 |
| Resultado obtenido | Ídem CP-22. |
| Estado | Bloqueado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-31 — Rechazar bloqueo superpuesto

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-31 · RF09 · F29 |
| Tipo | Negativa |
| Objetivo | Rechazar bloqueo superpuesto |
| Precondiciones | Bloqueo 16:00–18:00 activo. |
| Datos de entrada | 17:00–18:00 mismo día |
| Pasos | 1) Bloquear. |
| Resultado esperado | Mensaje "El intervalo se superpone con otro bloqueo activo". |
| Automatización | Selenium: `04_agenda_admin · CP-31` · SQL: SQL-53 |
| Resultado obtenido | Ídem CP-22. |
| Estado | Bloqueado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-32 — No bloquear sobre citas confirmadas

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-32 · RF09 · F29 |
| Tipo | Negativa |
| Objetivo | No bloquear sobre citas confirmadas |
| Precondiciones | Cita confirmada en el intervalo. |
| Datos de entrada | Intervalo que contiene la cita |
| Pasos | 1) Bloquear. |
| Resultado esperado | Mensaje "No se puede bloquear: hay N cita(s) confirmada(s) en ese intervalo". |
| Automatización | Manual · SQL: SQL-54 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-32.png o reporte Selenium] |

### F30 · Validar reglas de anticipación y cancelación (RF10)

#### CP-33 — Rechazar reservas más allá del horizonte

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-33 · RF10 · F30 |
| Tipo | Validación |
| Objetivo | Rechazar reservas más allá del horizonte |
| Precondiciones | Paciente en Reservar cita. |
| Datos de entrada | Fecha = hoy + 60 días (forzada) |
| Pasos | 1) Elegir médico y forzar la fecha. 2) Confirmar. |
| Resultado esperado | Mensaje "Solo puedes reservar hasta ..."; no se crea cita. |
| Automatización | Selenium: `01_reserva · CP-33` · SQL: SQL-19 |
| Resultado obtenido | Mensaje "Solo puedes reservar hasta ..."; no se creó cita (1,4 s). |
| Estado | Aprobado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-34 — No cancelar con menos de 24 h

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-34 · RF10 · F30 |
| Tipo | Negativa |
| Objetivo | No cancelar con menos de 24 h |
| Precondiciones | Cita propia que empieza en menos de 24 h. |
| Datos de entrada | — |
| Pasos | 1) Abrir el detalle. |
| Resultado esperado | No aparece Cancelar; aviso del plazo; la función rechaza con "Solo puedes cancelar con al menos 24 horas". |
| Automatización | Manual · SQL: SQL-31 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-34.png o reporte Selenium] |

#### CP-35 — Rechazar parámetros fuera de rango

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-35 · RF10 · F30 |
| Tipo | Validación |
| Objetivo | Rechazar parámetros fuera de rango |
| Precondiciones | Admin en Reglas de citas. |
| Datos de entrada | Máx. reprogramaciones = 9 |
| Pasos | 1) Escribir 9. 2) Guardar. |
| Resultado esperado | Mensaje "Ingresa un número entero entre 0 y 5"; el valor no cambia. |
| Automatización | Selenium: `04_agenda_admin · CP-35` · SQL: SQL-56 |
| Resultado obtenido | Ídem CP-22. |
| Estado | Bloqueado |
| Fecha / ejecutor | 2026-12-08 20:16 (Lima) · compañero QA [PENDIENTE: nombre] · Selenium WebDriver |
| Evidencia | docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html (+ captura en reportes/capturas) |

#### CP-36 — Un cambio de parámetro se aplica de inmediato

| Campo | Contenido |
|-------|-----------|
| ID / requisito | CP-36 · RF10 · F30 |
| Tipo | Positiva |
| Objetivo | Un cambio de parámetro se aplica de inmediato |
| Precondiciones | Admin y paciente con sesión. |
| Datos de entrada | Anticipación de reserva = 1440 min |
| Pasos | 1) Admin guarda 1440. 2) Paciente consulta los turnos de mañana. 3) Restaurar 120. |
| Resultado esperado | Con 1440, los turnos de mañana anteriores a esta hora + 24 h desaparecen; con 120 vuelven. |
| Automatización | Manual · SQL: SQL-20, SQL-60 |
| Resultado obtenido | [PENDIENTE] |
| Estado | No ejecutado |
| Fecha / ejecutor | [PENDIENTE] |
| Evidencia | [PENDIENTE: docs/evidencias/CP-36.png o reporte Selenium] |
