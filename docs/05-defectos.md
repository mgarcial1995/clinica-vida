# Registro de defectos

Plantilla: Anexo F. Severidad: Crítica / Alta / Media / Baja. Prioridad: Urgente / Alta / Media / Baja.
Estado: Abierto / En análisis / Corregido / Cerrado.

Hay dos grupos de defectos, y **no deben mezclarse en el informe**:

- **A. Defectos del código base de la docente** (`sistema_citas_medicas`), hallados al analizarlo (prueba estática)
  y reproducidos en un entorno local que simula Supabase. Justifican la decisión CAM-03 y el diseño propio.
  Antes de presentarlos como "defectos identificados durante las pruebas", **confirmar con la docente**
  si los acepta, porque no son del sistema que construyó el equipo.
- **B. Defectos del sistema propio**, encontrados por las pruebas del equipo durante el desarrollo
  (verificación en entorno simulado) y corregidos en la v0.1.0.

Los defectos que aparezcan al ejecutar oficialmente los casos de prueba en Supabase se agregan como DEF-09 en adelante.
**Si no aparecen defectos reales, no se inventan:** se documenta la limitación (instrucción de la docente, sección 4.4).

---

## A. Defectos del código base (referencia)

### DEF-01 — El índice único contra la doble reserva no se crea: dos pacientes pueden reservar el mismo turno

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | F08 (código base) · relacionado con RF03 |
| Entorno | `sistema_citas_medicas/supabase.sql` · PostgreSQL 16.15 local con esquema `auth` simulado · 2026-12-06 · pacientes de prueba A y B |
| Pasos para reproducir | 1) Ejecutar `supabase.sql`. 2) Revisar los índices de `appointments`. 3) Como paciente A, `book_appointment(<Dra. Ana>, <servicio>, mañana, '09:00')`. 4) Como paciente B, la misma llamada. 5) Contar citas en ese turno. |
| Resultado esperado | El paso 1 crea `appointment_slot_unique_active`; el paso 4 se rechaza con "Ese horario acaba de ser reservado". |
| Resultado obtenido | Las líneas 45 y 173 del script contienen `\n` como texto literal. psql reporta `invalid command \n` y `syntax error at or near "create"`; el índice no existe. El paso 4 **se acepta** y quedan **2 citas** en el mismo turno. |
| Causa probable | Saltos de línea escapados (`\n`) pegados como texto en el script. |
| Evidencia | Salida de consola de la reproducción (copiar al informe). [PENDIENTE: captura en Supabase] |
| Severidad / Prioridad | **Crítica** / Urgente: rompe la regla central del negocio. |
| Estado / responsable | Abierto en el código base. En el sistema propio se previene con `citas_turno_unico_activo` y lo cubren las pruebas SQL-15, SQL-16 y CP-10. |
| Pendiente | Ejecutar el script base en un proyecto Supabase aparte. En el SQL Editor de Supabase el síntoma probable es un error de sintaxis que detiene todo el script; registrar el comportamiento real. |

### DEF-02 — Los turnos ocupados por otros pacientes se muestran como disponibles

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | F06 (código base) · relacionado con RF01 |
| Entorno | `sistema_citas_medicas/app.js` línea 131 · mismo entorno local · 2026-12-06 |
| Pasos para reproducir | 1) Paciente A reserva mañana 09:00 con la Dra. Ana. 2) Paciente B ejecuta la misma consulta que usa `app.js` para calcular los turnos ocupados: `select start_time from appointments where doctor_id = ... and appointment_date = ...`. |
| Resultado esperado | B ve el turno 09:00 como ocupado. |
| Resultado obtenido | La consulta devuelve **0 filas** para B: la política RLS solo le deja ver sus propias citas. La interfaz le muestra el 09:00 como libre. Combinado con DEF-01, B termina reservándolo. |
| Causa probable | La disponibilidad se calcula en el navegador con una consulta que RLS restringe por paciente. |
| Evidencia | Salida de la consulta (`ocupados_visibles_para_b = 0`). [PENDIENTE: captura en Supabase] |
| Severidad / Prioridad | **Alta** / Alta |
| Estado / responsable | Abierto en el código base. En el sistema propio, `horarios_disponibles` se calcula en el servidor (`security definer`) sin exponer citas ajenas (SQL-09, SQL-24). |

### DEF-03 — Una cita pasada no se puede actualizar (p. ej., marcarla como atendida)

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | Cambio de estado del código base · relacionado con RF10 (regla de fecha futura) |
| Entorno | `supabase.sql`, restricción `appointment_future_date check (appointment_date >= current_date)` · mismo entorno local · 2026-12-06 |
| Pasos para reproducir | 1) Tener una cita con fecha de ayer. 2) Como admin: `update appointments set status = 'completed' where ...`. |
| Resultado esperado | La cita pasa a `completed` (atendida). |
| Resultado obtenido | `ERROR: new row for relation "appointments" violates check constraint "appointment_future_date"`. |
| Causa probable | PostgreSQL vuelve a evaluar un `CHECK` en cada `UPDATE`; una regla que solo aplica al crear la cita se implementó como restricción permanente. |
| Evidencia | Mensaje de error de la reproducción. [PENDIENTE: captura en Supabase] |
| Severidad / Prioridad | **Media** / Media: al día siguiente el admin no puede registrar la atención. |
| Estado / responsable | Abierto en el código base. El sistema propio valida la fecha futura solo en `reservar_cita` / `reprogramar_cita`. |

### DEF-04 — "Hoy" se calcula en UTC: después de las 19:00 (Lima) no se puede elegir la fecha de hoy

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | F06/F07 (código base) |
| Entorno | `app.js` líneas 76 y 125 (`new Date().toISOString().slice(0,10)`) · revisión estática · 2026-12-06 |
| Pasos para reproducir | 1) Abrir la app base entre las 19:00 y las 23:59 (hora de Lima). 2) Revisar el mínimo del selector de fecha y el indicador "Citas de hoy". |
| Resultado esperado | El mínimo es la fecha de hoy en Lima; "Citas de hoy" cuenta las de hoy. |
| Resultado obtenido | [PENDIENTE: reproducir en la app base] Por análisis del código, `toISOString()` devuelve la fecha en UTC (Lima = UTC−5), así que desde las 19:00 el mínimo pasa a mañana y el contador usa la fecha de mañana. |
| Severidad / Prioridad | Media / Media |
| Estado / responsable | En análisis (falta la reproducción dinámica). El sistema propio usa `hoyLima()` y `ahora_lima()` (DEC-06). |

### DEF-07 — Se puede reservar hoy a una hora que ya pasó

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | F07 (código base) · relacionado con RF10 |
| Entorno | `supabase.sql`, función `book_appointment` · revisión estática · 2026-12-06 |
| Pasos para reproducir | 1) A las 15:00, reservar para hoy a las 09:00. |
| Resultado esperado | Rechazo: la hora ya pasó. |
| Resultado obtenido | [PENDIENTE: reproducir] La función solo compara `p_date < current_date`; no valida la hora. |
| Severidad / Prioridad | Media / Media |
| Estado / responsable | En análisis. El sistema propio compara fecha + hora contra `ahora_lima()` (SQL-18). |

---

## B. Defectos del sistema propio (encontrados por las pruebas del equipo)

### DEF-05 — La agenda del médico mostraba citas canceladas

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | F17 · RF08 |
| Entorno | v0.1.0 (pre-entrega) · PostgreSQL 16 local con `auth` simulado · 2026-12-06 · prueba SQL-41 |
| Pasos para reproducir | 1) Paciente reserva y luego cancela una cita; otro paciente reserva en la misma fecha. 2) La médica consulta `agenda_medico(fecha)`. |
| Resultado esperado | 1 cita (solo la activa). |
| Resultado obtenido | 2 citas: la prueba SQL-41 falló con `FALLO SQL-41 la médica ve su agenda del día`. |
| Causa probable | La consulta de la agenda no filtraba por estado. |
| Corrección | Se agregó `and c.estado <> 'CANCELADA'` en `agenda_medico` (CAM-06). |
| Verificación | Re-ejecución de `pruebas_reglas.sql`: SQL-41 OK y las demás aserciones siguen OK (regresión). |
| Severidad / Prioridad | Media / Alta |
| Estado / responsable | **Corregido** (pendiente cerrar tras la ejecución oficial de CP-27) · desarrollo |

### DEF-06 — Los turnos disponibles se mostraban como botones vacíos

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | F06 · RF01 |
| Entorno | v0.1.0 (pre-entrega) · Chrome (sin ventana) + API simulada sobre PostgreSQL 16 · 2026-12-06 · prueba de extremo a extremo |
| Pasos para reproducir | 1) Paciente elige especialidad, médico y fecha con disponibilidad. |
| Resultado esperado | Botones con la hora (08:00, 08:30, …) y `data-testid="turno-0800"`. |
| Resultado obtenido | Aparecían 16 botones sin texto y con `data-testid="turno-"`; no se podía elegir un turno. |
| Causa probable | `horarios_disponibles` devolvía una sola columna; el resultado se serializó como valores sueltos y la interfaz esperaba objetos con la propiedad `hora`. |
| Corrección | La función devuelve dos columnas (`hora`, `hora_texto`) para que siempre sea una lista de objetos (CAM-05). |
| Verificación | Re-ejecución de la prueba de extremo a extremo y de la suite Selenium: turnos con hora visibles; CP-01 a CP-03 OK. |
| Severidad / Prioridad | Alta / Urgente (bloqueaba la reserva) |
| Estado / responsable | **Corregido** (pendiente cerrar tras la ejecución oficial de CP-01) · desarrollo |

### DEF-08 — En "Mis citas", pulsar Buscar antes de que termine la carga inicial recarga la página y se pierde la validación

| Campo | Contenido |
|-------|-----------|
| Funcionalidad / RF | F13 · RF06 (también afecta la vista de citas del administrador) |
| Entorno | **Entorno oficial**: app v0.2.0 conectada al proyecto Supabase real · Chrome controlado por Selenium WebDriver [PENDIENTE: versión de Chrome y URL probada] · 2026-12-08 20:17 (Lima) · usuario paciente1.clinicavida@ejemplo.com |
| Detectado por | Prueba automatizada CP-20 (primera corrida Selenium del compañero de QA) |
| Pasos para reproducir | 1) Iniciar sesión como paciente. 2) Abrir "Mis citas". 3) **Sin esperar a que cargue la tabla**, ingresar Desde = una fecha posterior a Hasta. 4) Pulsar Buscar. |
| Resultado esperado | Mensaje "La fecha desde no puede ser posterior a la fecha hasta", sin salir de la pantalla. |
| Resultado obtenido | La página se recarga (la URL pasa a `/?#/mis-citas`), los filtros se borran y el mensaje no aparece. Selenium: `TimeoutError: [buscar-mensaje] no se hizo visible` tras 15 s. Reproducido de nuevo en entorno local con 1,5 s de latencia: misma recarga. |
| Causa | La vista dibujaba el formulario, **esperaba** la carga inicial de citas y recién después conectaba el evento `submit`. Durante esa espera el botón ya era visible; un clic disparaba el envío nativo del formulario HTML (recarga). Además, la carga inicial podía llegar después de una búsqueda filtrada y sobrescribirla. |
| Evidencia | `docs/evidencias/selenium/2026-12-08/reporte-selenium_2026-12-08_20-17.html` (caso CP-20) [PENDIENTE: agregar la captura FALLO_… de `reportes/capturas`]. |
| Severidad / Prioridad | Media / Alta (el usuario pierde lo que escribió; el filtro no se aplica) |
| Corrección (v0.2.1) | `vistaMisCitas` y `vistaAdminCitas` conectan los eventos **antes** de la carga inicial; `tablaCitas` descarta respuestas de búsquedas anteriores. |
| Verificación | Reproducción local antes/después: antes recarga y sin mensaje; después sin recarga y mensaje visible. Prueba de extremo a extremo completa sin regresiones. **Pendiente:** re-ejecutar CP-18, CP-19 y CP-20 con Selenium en el entorno oficial para cerrar el defecto. |
| Estado / responsable | **Corregido** (pendiente cerrar tras re-ejecución) · desarrollo: Martín · verificación: compañero QA |

---

## Recomendaciones de mejora (sección 4.5)

| Defecto | Causa probable | Cambio aplicado o propuesto | Cómo comprobar la corrección |
|---------|---------------|-----------------------------|-----------------------------|
| DEF-01 | `\n` literales en el script | Corregir el script y agregar una prueba automática que verifique que el índice existe (`pg_indexes`) y que rechaza un duplicado. | SQL-16 y CP-10 en verde. |
| DEF-02 | Disponibilidad calculada en el cliente bajo RLS | Calcular la disponibilidad en una función del servidor que no exponga datos ajenos. | CP-03 con dos pacientes distintos. |
| DEF-03 | Regla de creación implementada como `CHECK` | Validar la fecha futura solo al crear o reprogramar. | Actualizar una cita de ayer sin error. |
| DEF-04 | Uso de UTC para "hoy" | Calcular la fecha con `Intl.DateTimeFormat` en `America/Lima`. | Ejecutar CP-04 después de las 19:00. |
| DEF-05 | Falta de filtro por estado | Filtro en la consulta y prueba de regresión. | SQL-41 / CP-27. |
| DEF-06 | Contrato de datos ambiguo entre la API y la interfaz | Salida con al menos dos columnas y prueba de extremo a extremo. | CP-01 automatizado. |
| DEF-07 | Validación solo por fecha | Comparar fecha + hora contra la hora actual de Lima. | SQL-18 / reserva de hoy a una hora pasada. |
| DEF-08 | Eventos conectados después de una carga asíncrona | Conectar los eventos antes de cargar datos; descartar respuestas viejas. Preventivo: revisar el mismo patrón en todas las vistas (hecho: solo estaban afectadas las 2 vistas de búsqueda). | Re-ejecutar CP-20 con Selenium; probar con la red limitada (DevTools → Slow 3G). |
