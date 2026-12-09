# Matriz de trazabilidad

Plantilla: Anexo G. Actualizar cada vez que se ejecute un caso o se registre un defecto.

Estado de implementación: *Implementada* = código terminado y verificado por el equipo de desarrollo en entorno simulado; pasa a *Verificada* cuando sus casos se aprueban en el entorno oficial.

| Funcionalidad | Requisito | Caso(s) de prueba | Selenium | Pruebas SQL | Defecto(s) | Estado de implementación |
|---------------|-----------|-------------------|----------|-------------|------------|--------------------------|
| F06 Consultar horarios disponibles | RF01 | CP-01, CP-02, CP-03, CP-04 | CP-01, CP-02, CP-03 | SQL-02, SQL-03, SQL-06, SQL-07, SQL-09 | DEF-02 (base), DEF-04 (base), DEF-06 | Implementada · casos automatizados aprobados (faltan manuales) |
| F07 Reservar una cita | RF02 | CP-05, CP-06, CP-07, CP-08, CP-09 | CP-05, CP-06, CP-07 | SQL-08, SQL-13, SQL-14 | DEF-07 (base) | Implementada · casos automatizados aprobados (faltan manuales) |
| F08 Prevenir doble reserva | RF03 | CP-10, CP-11 | CP-10 | SQL-15, SQL-16 | DEF-01 (base) | Implementada · casos automatizados aprobados (faltan manuales) |
| F11 Reprogramar una cita | RF04 | CP-12, CP-13, CP-14, CP-15 | CP-12 | SQL-26, SQL-27, SQL-29, SQL-30, SQL-32, SQL-33 | — | Implementada · casos automatizados aprobados (faltan manuales) |
| F12 Consultar detalle de una cita | RF05 | CP-16, CP-17 | CP-16, CP-17 | SQL-21, SQL-22, SQL-23, SQL-24 | — | Implementada · casos automatizados aprobados (faltan manuales) |
| F13 Buscar citas por fecha o estado | RF06 | CP-18, CP-19, CP-20, CP-21 | CP-18, CP-19, CP-20 | SQL-36, SQL-38 | DEF-08 | Implementada · 1.ª corrida con fallo (corregido, pendiente re-ejecución) |
| F16 Configurar disponibilidad del médico | RF07 | CP-22, CP-23, CP-24, CP-25, CP-26 | CP-22, CP-23, CP-24 | SQL-44, SQL-45, SQL-46, SQL-47, SQL-48, SQL-61 | — | Implementada · pruebas bloqueadas en 1.ª corrida |
| F17 Consultar agenda diaria del médico | RF08 | CP-27, CP-28, CP-29 | — | SQL-41, SQL-42 | DEF-05 | Implementada (pendiente ejecución oficial) |
| F29 Bloquear horario no disponible | RF09 | CP-30, CP-31, CP-32 | CP-30, CP-31 | SQL-51, SQL-52, SQL-53, SQL-54 | — | Implementada · pruebas bloqueadas en 1.ª corrida |
| F30 Validar reglas de anticipación y cancelación | RF10 | CP-33, CP-34, CP-35, CP-36 | CP-33, CP-35 | SQL-19, SQL-20, SQL-31, SQL-56, SQL-60 | DEF-03 (base) | Implementada · pruebas bloqueadas en 1.ª corrida |

## Cobertura

- Funcionalidades con casos diseñados: 10/10.
- Funcionalidades con Selenium: 9/10 (F06, F07, F08, F11, F12, F13, F16, F29, F30). Mínimo exigido: 5.
- Casos totales: 36 · automatizados: 20 · manuales: 16.
- F17 no tiene Selenium: requiere una cuenta médico vinculada; se prueba manualmente (CP-27 a CP-29) y con SQL-41/42.

(base) = defecto del código base de la docente, hallado al analizarlo; no es un defecto del sistema propio.
