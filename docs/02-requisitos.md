# Requisitos funcionales (RF) y no funcionales (RNF)

Plantilla: Anexo D. Las reglas y mensajes coinciden con `supabase/02_funciones.sql` (fuente de verdad).
Valores configurables (F30) entre corchetes, con su valor inicial: [anticipación de reserva = 120 min],
[horizonte = 30 días], [plazo de cambio = 24 h], [máx. reprogramaciones = 2].

---

## RF01 — Consultar horarios disponibles (F06)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF01 · F06 |
| Descripción | Permite al paciente ver los turnos libres de 30 minutos de un médico en una fecha, para elegir uno al reservar o reprogramar. |
| Actor / autorización | Paciente autenticado (también disponible para médico y admin). Función `horarios_disponibles`. |
| Precondiciones | Sesión iniciada; existen especialidad y médico activos. |
| Entradas | Médico (obligatorio, activo); fecha (obligatoria, entre hoy y hoy + [horizonte]). |
| Proceso | Genera turnos de 30 min dentro de los rangos de disponibilidad del médico para ese día de la semana (F16); excluye: días con excepción, intervalos bloqueados (F29), turnos con cita no cancelada y turnos que empiezan antes de ahora + [anticipación de reserva]. |
| Salida | Lista ordenada de horas libres, o el mensaje "No hay horarios disponibles para esa fecha". |
| Prioridad | Alta |
| Criterio de aceptación | **Dado** que la Dra. Ana Pérez atiende los lunes de 08:00 a 12:00 y de 14:00 a 18:00 y no tiene citas, **cuando** el paciente consulta un lunes futuro, **entonces** se muestran 16 turnos. **Dado** que un turno ya fue reservado, **cuando** se consulta de nuevo, **entonces** ese turno no aparece. **Dado** un médico sin disponibilidad, **cuando** se consulta, **entonces** se muestra el mensaje y ningún turno. |

## RF02 — Reservar una cita (F07)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF02 · F07 |
| Descripción | Permite al paciente registrar una cita con un médico en un turno disponible. |
| Actor / autorización | Solo usuarios con rol `paciente`. Función `reservar_cita`. |
| Precondiciones | Sesión iniciada como paciente; turno visible en RF01. |
| Entradas | Especialidad, médico, fecha y hora (obligatorios); motivo (opcional, máx. 300 caracteres, sin datos clínicos sensibles). |
| Proceso | Valida: rol paciente; médico y especialidad activos; hora en punto o y media; turno dentro de la disponibilidad; sin excepción ni bloqueo; reglas de RF10; turno libre (RF03); el paciente no tiene otra cita activa a la misma fecha y hora. Registra la cita en estado `CONFIRMADA` y su historial (`CREADA`). |
| Salida | Mensaje "Cita reservada correctamente" y detalle de la cita (RF05). Si falla, mensaje específico sin crear la cita. |
| Prioridad | Alta |
| Criterio de aceptación | **Dado** que el paciente inició sesión y existe un turno libre, **cuando** selecciona especialidad, médico, fecha y hora y confirma, **entonces** la cita queda `CONFIRMADA` y se muestra su detalle. **Dado** que falta un dato obligatorio o no eligió turno, **cuando** confirma, **entonces** se indica qué falta y no se crea la cita. |

## RF03 — Prevenir doble reserva (F08)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF03 · F08 |
| Descripción | Garantiza que no existan dos citas activas para el mismo médico, fecha y hora, incluso si dos pacientes confirman al mismo tiempo. |
| Actor / autorización | Sistema (se activa en RF02 y RF04). |
| Precondiciones | — |
| Entradas | Médico, fecha y hora de la reserva o reprogramación. |
| Proceso | Verificación previa en la función y garantía definitiva con el índice único parcial `citas_turno_unico_activo (medico_id, fecha, hora) WHERE estado <> 'CANCELADA'`. Si el índice rechaza la operación, se responde con un mensaje claro. Las citas canceladas liberan el turno. |
| Salida | "Ese horario ya fue reservado. Elige otro horario." No se crea una segunda cita. |
| Prioridad | Alta |
| Criterio de aceptación | **Dado** que dos pacientes tienen en pantalla el mismo turno libre, **cuando** el primero confirma y luego el segundo confirma, **entonces** solo existe la cita del primero y el segundo recibe el mensaje de turno ya reservado. |

## RF04 — Reprogramar una cita (F11)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF04 · F11 |
| Descripción | Permite al paciente cambiar la fecha u hora de su cita con el mismo médico. |
| Actor / autorización | Paciente dueño de la cita. Función `reprogramar_cita`. |
| Precondiciones | Cita propia en estado `CONFIRMADA`, que empieza dentro de [plazo de cambio] o más, con menos de [máx. reprogramaciones] reprogramaciones. |
| Entradas | Nueva fecha y nueva hora (turno libre de RF01). |
| Proceso | Valida las precondiciones; que el turno nuevo sea distinto del actual; y el turno nuevo con las mismas reglas de RF02 y RF03. Actualiza fecha/hora, incrementa el contador y registra el historial (`REPROGRAMADA`, con valores anterior y nuevo). |
| Salida | "Cita reprogramada correctamente"; el detalle muestra la nueva fecha/hora y "n de 2". El turno anterior queda libre. |
| Prioridad | Alta |
| Criterio de aceptación | **Dado** una cita confirmada a más de 24 h, **cuando** el paciente elige un turno libre y confirma, **entonces** la cita cambia y el turno anterior vuelve a estar disponible. **Dado** una cita a menos de 24 h o con 2 reprogramaciones, **entonces** no se ofrece la opción y la función la rechaza con mensaje. |

## RF05 — Consultar detalle de una cita (F12)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF05 · F12 |
| Descripción | Muestra todos los datos de una cita seleccionada, su historial y las acciones permitidas. |
| Actor / autorización | Paciente dueño, médico asignado o administrador. Función `detalle_cita`. |
| Precondiciones | Sesión iniciada. |
| Entradas | Identificador de la cita (desde la lista o la URL `#/cita/<id>`). |
| Proceso | Verifica permiso; si no corresponde, responde igual que si no existiera (no revela información). Calcula si se puede cancelar o reprogramar según RF10. |
| Salida | Fecha, hora, médico, especialidad, estado, motivo, reprogramaciones, código e historial; botones según reglas. |
| Prioridad | Media |
| Criterio de aceptación | **Dado** que el paciente tiene una cita, **cuando** abre su detalle, **entonces** ve todos los datos e historial. **Dado** que otro paciente abre la misma URL, **entonces** ve "No se encontró la cita". |

## RF06 — Buscar citas por fecha o estado (F13)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF06 · F13 |
| Descripción | Filtra citas por rango de fechas y/o estado. |
| Actor / autorización | Paciente (sus citas), médico (sus citas asignadas), administrador (todas). Función `buscar_citas`. |
| Precondiciones | Sesión iniciada. |
| Entradas | Desde, hasta (opcionales; desde ≤ hasta); estado (opcional: `CONFIRMADA`, `CANCELADA`, `ATENDIDA`). |
| Proceso | Valida el rango y el estado; aplica el alcance por rol; ordena por fecha y hora descendente. |
| Salida | Tabla con el total de resultados, o "No se encontraron citas con esos criterios". |
| Prioridad | Media |
| Criterio de aceptación | **Dado** que el paciente tiene citas confirmadas y canceladas, **cuando** filtra por `CONFIRMADA`, **entonces** solo ve confirmadas. **Dado** desde > hasta, **cuando** busca, **entonces** se muestra un mensaje de error y no se consulta. |

## RF07 — Configurar disponibilidad del médico (F16)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF07 · F16 |
| Descripción | Define los días y rangos horarios semanales en que atiende un médico y las excepciones de día completo. |
| Actor / autorización | Administrador (cualquier médico) o el médico (solo su agenda). Funciones `agregar_disponibilidad`, `eliminar_disponibilidad`, `agregar_excepcion`, `eliminar_excepcion`. |
| Precondiciones | Médico registrado. |
| Entradas | Rango: día de la semana, hora inicio, hora fin (en punto o y media, fin > inicio). Excepción: fecha (≥ hoy) y motivo (≥ 3 caracteres). |
| Proceso | Rechaza rangos superpuestos del mismo día. No permite eliminar un rango con citas confirmadas futuras ni registrar una excepción en un día con citas confirmadas. Una excepción por médico y fecha. |
| Salida | Rango o excepción registrados; los turnos de RF01 se recalculan. |
| Prioridad | Alta |
| Criterio de aceptación | **Dado** un médico sin rangos el domingo, **cuando** el admin agrega 09:00–11:00, **entonces** aparecen 4 turnos ese día. **Dado** un rango 09:00–11:00, **cuando** se intenta 10:00–12:00, **entonces** se rechaza por superposición. |

## RF08 — Consultar agenda diaria del médico (F17)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF08 · F17 |
| Descripción | Muestra al médico sus citas asignadas para una fecha. |
| Actor / autorización | Médico (su agenda); administrador (agenda de cualquier médico). Pacientes: no autorizado. Función `agenda_medico`. |
| Precondiciones | Usuario médico vinculado a un registro de médico. |
| Entradas | Fecha (por defecto, hoy en Lima); médico (solo admin). |
| Proceso | Lista las citas no canceladas del médico en esa fecha, ordenadas por hora. |
| Salida | Tabla hora / paciente / motivo / estado con total, o "No hay citas asignadas". |
| Prioridad | Media |
| Criterio de aceptación | **Dado** que la médica tiene 1 cita confirmada y 1 cancelada el lunes, **cuando** consulta ese lunes, **entonces** ve solo 1 cita. **Dado** que un paciente intenta acceder a la agenda, **entonces** se le niega el acceso. |

## RF09 — Bloquear horario no disponible (F29)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF09 · F29 |
| Descripción | Bloquea un intervalo horario puntual de un médico para impedir nuevas reservas. |
| Actor / autorización | Administrador o el médico (su agenda). Funciones `bloquear_horario`, `desbloquear_horario`. |
| Precondiciones | Médico registrado. |
| Entradas | Fecha, hora inicio, hora fin (en punto o y media, fin > inicio, intervalo futuro), motivo (≥ 3 caracteres). |
| Proceso | Rechaza: intervalos pasados, superposición con otro bloqueo activo y bloqueos sobre citas confirmadas. Desbloquear desactiva el bloqueo (se conserva el registro). |
| Salida | Bloqueo activo; los turnos del intervalo desaparecen de RF01 y RF02 los rechaza ("Ese horario está bloqueado"). |
| Prioridad | Alta |
| Criterio de aceptación | **Dado** que la Dra. Ana atiende de 14:00 a 18:00, **cuando** el admin bloquea 16:00–18:00, **entonces** el paciente deja de ver los turnos 16:00, 16:30, 17:00 y 17:30. **Dado** una cita confirmada a las 11:00, **cuando** se intenta bloquear 11:00–12:00, **entonces** se rechaza. |

## RF10 — Validar reglas de anticipación y cancelación (F30)

| Campo | Contenido |
|-------|-----------|
| Código / catálogo | RF10 · F30 |
| Descripción | Aplica límites configurables de anticipación para reservar, cancelar y reprogramar. |
| Actor / autorización | Sistema. Solo el administrador modifica los parámetros (`actualizar_configuracion`). |
| Precondiciones | Parámetros cargados en `configuracion`. |
| Entradas | Parámetros: anticipación de reserva (0–1440 min), horizonte (1–180 días), plazo de cambio (0–168 h), máx. reprogramaciones (0–5). |
| Proceso | En RF02/RF04: rechaza turnos pasados, con menos de [anticipación de reserva] o más allá de [horizonte]. En cancelación/reprogramación: rechaza si faltan menos de [plazo de cambio] horas. Valida los rangos al modificar parámetros. Todo en hora de Lima. |
| Salida | Mensajes: "Las citas deben reservarse con al menos N minutos de anticipación", "Solo puedes reservar hasta N días hacia adelante", "Solo puedes cancelar con al menos N horas de anticipación", "El valor de X debe estar entre A y B". |
| Prioridad | Alta |
| Criterio de aceptación | **Dado** una cita que empieza en 5 horas, **cuando** el paciente intenta cancelarla, **entonces** se rechaza y la cita sigue `CONFIRMADA`. **Dado** el admin, **cuando** ingresa 9 como máximo de reprogramaciones, **entonces** se rechaza por estar fuera de 0–5. |

---

## Requisitos no funcionales (RNF)

| Código | Característica (ISO/IEC 25010) | Condición medible | Método de verificación | Valor esperado |
|--------|-------------------------------|-------------------|------------------------|----------------|
| RNF01 | Seguridad — confidencialidad | Porcentaje de tablas con RLS activo y sin permisos de escritura directa para `anon`/`authenticated`. | Consulta `select relname, relrowsecurity from pg_class ...` en Supabase + pruebas SQL-17, SQL-24, SQL-59 + CP-17. | 100 % de tablas (9/9) con RLS; 0 escrituras directas permitidas. |
| RNF02 | Fiabilidad — integridad de datos | Número de citas activas duplicadas por (médico, fecha, hora). | CP-10, SQL-15, SQL-16 y consulta de control `select medico_id, fecha, hora, count(*) from citas where estado <> 'CANCELADA' group by 1,2,3 having count(*) > 1`. | 0 duplicados. |
| RNF03 | Eficiencia de desempeño — tiempo de respuesta | Tiempo de respuesta de `horarios_disponibles` y `reservar_cita` medido en el navegador (pestaña Red de DevTools). | 20 mediciones por operación en la URL publicada; se reporta el percentil 95. | p95 ≤ 2 s. |
| RNF04 | Usabilidad — capacidad de aprendizaje / protección contra errores | (a) Pasos para reservar desde el inicio de sesión. (b) Porcentaje de validaciones que muestran un mensaje claro en español. | (a) Conteo de interacciones en CP-05. (b) Revisión de los CP negativos y de validación. | (a) ≤ 6 interacciones. (b) 100 %. |
| RNF05 | Compatibilidad / portabilidad | Funcionamiento de CP-01, CP-05 y CP-12 en navegadores y anchos de pantalla. | Ejecución manual en Chrome y Edge (últimas versiones estables) y en vista móvil de 375 px. | 100 % aprobados; sin desplazamiento horizontal salvo en tablas. |
| RNF06 | Mantenibilidad — modificabilidad | Reglas de anticipación y cancelación modificables sin cambiar código; cobertura de pruebas de las funciones RPC. | Cambiar un parámetro desde la interfaz (CP-36) y verificar su efecto; contar RPC con al menos una aserción en `pruebas_reglas.sql`. | 4/4 parámetros configurables; 100 % de RPC con prueba. |
