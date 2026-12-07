# Catálogo de las 10 funcionalidades seleccionadas

Fuente: Anexo A de los lineamientos (nombres, niveles y puntajes oficiales, sin modificar).

## Selección (formato oficial de propuesta)

| Código | Nombre exacto | Nivel | Puntos | Actor principal | ¿Ya existe en el sistema base? |
|--------|---------------|-------|--------|-----------------|--------------------------------|
| F06 | Consultar horarios disponibles | M | 2 | Paciente | Parcial |
| F07 | Reservar una cita | A | 3 | Paciente | Sí |
| F08 | Prevenir doble reserva | A | 3 | Sistema / Paciente | Parcial (defectuosa) |
| F11 | Reprogramar una cita | A | 3 | Paciente | No |
| F12 | Consultar detalle de una cita | B | 1 | Paciente | No |
| F13 | Buscar citas por fecha o estado | M | 2 | Paciente / Administrativo | No |
| F16 | Configurar disponibilidad del médico | A | 3 | Administrador / Médico | No |
| F17 | Consultar agenda diaria del médico | M | 2 | Médico | No |
| F29 | Bloquear horario no disponible | A | 3 | Administrador / Médico | No |
| F30 | Validar reglas de anticipación y cancelación | A | 3 | Sistema | No |
| | **Total** | 1 B · 3 M · 6 A | **25** | | |

Cumple las reglas obligatorias: 10 códigos distintos, incluye avanzadas e intermedias, 25 puntos (rango ideal 22–25).

### ¿Por qué "Parcial" en F06 y F08?

- **F06:** la base calcula los horarios libres en el navegador con turnos fijos y consultando la tabla de citas.
  Bajo RLS el paciente solo ve sus propias citas, así que los turnos ocupados por otros aparecen libres (DEF-02).
  No existe el concepto de disponibilidad del médico.
- **F08:** la base intenta un índice único, pero el script no lo crea (DEF-01). En la reproducción local,
  dos pacientes reservaron el mismo turno.

## Qué aporta cada funcionalidad

| Código | Necesidad que atiende | Regla o validación principal | Resultado verificable |
|--------|----------------------|------------------------------|-----------------------|
| F06 | El paciente necesita saber qué turnos puede tomar. | Solo turnos dentro de la disponibilidad del médico, sin excepción, sin bloqueo, no ocupados y con la anticipación mínima. | Lista de turnos de 30 min; mensaje si no hay. |
| F07 | Registrar una cita sin intermediarios. | Médico y especialidad activos, turno válido, reglas F30, un paciente no puede tener dos citas a la misma hora. | Cita `CONFIRMADA` con su detalle e historial. |
| F08 | Evitar que dos pacientes tengan el mismo turno. | Índice único parcial `(medico_id, fecha, hora)` para citas no canceladas, también ante reservas simultáneas. | El segundo intento recibe "Ese horario ya fue reservado". |
| F11 | Cambiar fecha/hora sin cancelar y volver a reservar. | Cita propia, confirmada, ≥ 24 h de anticipación, máximo 2 reprogramaciones, nuevo turno disponible. | Cita con nueva fecha/hora, contador e historial actualizados; el turno anterior se libera. |
| F12 | Ver toda la información de una cita. | Solo el paciente dueño, el médico asignado o el admin; si no, "No se encontró la cita". | Datos completos, historial y acciones permitidas. |
| F13 | Encontrar citas rápidamente. | Rango de fechas válido (desde ≤ hasta), estado válido; alcance según rol. | Tabla filtrada con el total de resultados. |
| F16 | Definir cuándo atiende cada médico. | Rangos sin superposición, en punto o y media; no se elimina un rango ni se crea una excepción si hay citas confirmadas afectadas. | Rangos y excepciones registrados; los turnos de F06 cambian. |
| F17 | El médico necesita su lista de pacientes del día. | Solo médicos (su agenda) y admin (cualquier médico); excluye canceladas. | Tabla de citas del día ordenada por hora. |
| F29 | Retirar un intervalo puntual (reunión, emergencia). | Intervalo futuro, sin superposición con otro bloqueo, sin citas confirmadas dentro. | Bloqueo activo; los turnos desaparecen de F06 y se rechaza reservarlos. |
| F30 | Reglas de anticipación y cancelación configurables. | 4 parámetros con rangos válidos; solo el admin los modifica. | Reserva, cancelación y reprogramación rechazadas con mensaje cuando no cumplen. |

## Funcionalidades de soporte (implementadas, NO contadas)

| Código | Funcionalidad | Por qué existe |
|--------|---------------|----------------|
| F01 | Crear cuenta de paciente | Necesaria para que existan pacientes. |
| F02 / F03 | Iniciar / cerrar sesión | Necesarias para los permisos por rol. |
| F04 / F05 | Consultar especialidades / médicos por especialidad | Pasos previos para elegir médico en F06/F07. |
| F09 | Consultar mis citas | Es la vista sin filtros de F13. |
| F10 | Cancelar una cita | F30 regula la cancelación; sin ella no se puede probar esa regla. |

## Distinción entre F16 y F29

Para cumplir la regla de "no dividir una funcionalidad en dos":
- **F16** define la agenda **recurrente** (rangos por día de la semana) y las **excepciones de día completo**
  (vacaciones, feriado).
- **F29** bloquea un **intervalo horario puntual** en una fecha concreta (p. ej., 16:00–18:00 del 14/12).

Son capacidades con reglas, datos y resultados distintos, y el catálogo oficial las lista por separado.
