# CLAUDE.md — Clínica Vida (Producto Acreditable · Calidad de Software · USIL)

Contexto para cualquier persona o asistente de IA que trabaje en este repositorio.
**Léelo completo antes de cambiar código o documentos.** Si una decisión cambia, actualiza
este archivo y `docs/00-registro-de-cambios.md` en el mismo commit.

## 1. Qué es este proyecto

Producto Acreditable del curso **Calidad de Software** (USIL, Ingeniería Empresarial y de Sistemas,
docente Mg. Ing. Claudia Dejo Prado). Es un sistema web de gestión de citas médicas para la clínica
ficticia **Clínica Vida**. Se evalúa la implementación de 10 funcionalidades del catálogo oficial y,
sobre todo, la **calidad**: requisitos, modelos (ISO/IEC 25010, CMMI), normas (ISO/IEC/IEEE 12207,
ISO 9001, ISO/IEC 14764), pruebas, defectos y automatización con Selenium.

- Equipo: 4 personas (2 desarrolladores: código, pruebas y Selenium; 2 de apoyo: informe y exposición).
- Entregables: informe (Word/PDF, APA 7), código + enlace funcional, proyecto Selenium con evidencias,
  matriz de trazabilidad, catálogo de funcionalidades, registro de cambios y PPT (máx. 15 min).
- Los lineamientos oficiales de la docente mandan sobre cualquier cosa escrita aquí.

## 2. Decisiones tomadas (no cambiar sin registrarlo)

| ID | Decisión | Motivo |
|----|----------|--------|
| DEC-01 | Se construye desde cero; el código base de la docente (`../sistema_citas_medicas`) solo se usa como referencia y objeto de análisis. | El análisis del código base encontró defectos (ver `docs/05-defectos.md`) y 7 de las funcionalidades inicialmente elegidas ya existían en él. |
| DEC-02 | Selección rebalanceada hacia funcionalidades que la base NO tiene (25 puntos). | La tabla oficial de selección pregunta "¿Ya existe en el sistema base?": se busca demostrar implementación propia. |
| DEC-03 | Stack: HTML + CSS + JavaScript (módulos ES, sin framework) + Supabase (PostgreSQL, Auth, RLS). Publicación estática (Vercel o Netlify). | Mismo stack del curso; simple de explicar en la sustentación. |
| DEC-04 | Toda escritura pasa por funciones RPC `security definer` con las reglas de negocio; los clientes solo tienen `SELECT` protegido por RLS. | Las reglas no se pueden saltar desde el navegador. |
| DEC-05 | F08 se garantiza con un **índice único parcial** en BD (`citas_turno_unico_activo`), no solo con validación en la interfaz. | Resiste reservas simultáneas (condición de carrera). |
| DEC-06 | Toda regla de fecha/hora se evalúa en `America/Lima` (`public.ahora_lima()` en BD, `hoyLima()` en JS). Nunca usar `toISOString()` para "hoy". | El código base falla después de las 19:00 por usar UTC. |
| DEC-07 | Automatización con **Selenium WebDriver + Node.js (Mocha + mochawesome)**. Los `<input type="date">` se llenan por JavaScript en las pruebas. | `sendKeys` en campos de fecha depende del idioma del navegador. |
| DEC-08 | Roles (`paciente`, `medico`, `admin`) solo se asignan por SQL (`supabase/05_asignar_roles.sql`). | No se eligió F23 (administrar usuarios y roles). |
| DEC-09 | Credenciales en `.env` (local) o variables de entorno (Vercel); `npm run configurar` genera `app/js/supabase/credenciales.js`. Solo se acepta la clave publishable/anon; el script rechaza claves secretas. | No subir datos del proyecto a Git y evitar exponer claves que saltan la RLS. |

## 3. Funcionalidades seleccionadas (25 puntos)

Nombres **exactos** del Anexo A. No cambiar nivel ni puntaje.

| Código | Funcionalidad | Nivel | Pts | RF | ¿Existe en base? |
|--------|---------------|-------|-----|----|------------------|
| F06 | Consultar horarios disponibles | M | 2 | RF01 | Parcial |
| F07 | Reservar una cita | A | 3 | RF02 | Sí |
| F08 | Prevenir doble reserva | A | 3 | RF03 | Parcial (con defecto) |
| F11 | Reprogramar una cita | A | 3 | RF04 | No |
| F12 | Consultar detalle de una cita | B | 1 | RF05 | No |
| F13 | Buscar citas por fecha o estado | M | 2 | RF06 | No |
| F16 | Configurar disponibilidad del médico | A | 3 | RF07 | No |
| F17 | Consultar agenda diaria del médico | M | 2 | RF08 | No |
| F29 | Bloquear horario no disponible | A | 3 | RF09 | No |
| F30 | Validar reglas de anticipación y cancelación | A | 3 | RF10 | No |

**Soporte implementado pero NO contado** (no sumar puntos ni presentarlo como seleccionado):
crear cuenta (F01), iniciar/cerrar sesión (F02/F03), especialidades y médicos (F04/F05),
mis citas (F09) y cancelar cita (F10). Cancelar existe porque F30 regula la cancelación.

**F16 vs F29 (no son la misma funcionalidad):** F16 define la agenda *recurrente* (rangos por día de
la semana) y *excepciones de día completo*. F29 bloquea un *intervalo horario puntual* en una fecha.

## 4. Reglas de negocio (valores en tabla `configuracion`, editables por el admin)

| Clave | Valor inicial | Regla |
|-------|---------------|-------|
| `anticipacion_min_reserva_min` | 120 | No se reserva ni reprograma hacia un turno que empiece en menos de 120 min. |
| `horizonte_max_reserva_dias` | 30 | No se reserva más de 30 días hacia adelante. |
| `anticipacion_min_cambio_horas` | 24 | El paciente solo cancela o reprograma hasta 24 h antes de la cita. |
| `max_reprogramaciones` | 2 | Una cita se reprograma como máximo 2 veces. |

Otras reglas fijas:
- Turnos de 30 min dentro de la disponibilidad del médico; horas en punto o y media.
- Estados: `CONFIRMADA`, `CANCELADA`, `ATENDIDA`. Las canceladas liberan el turno.
- Un paciente no puede tener dos citas activas a la misma fecha y hora (aunque sea con otro médico).
- No se puede registrar excepción ni bloqueo sobre citas confirmadas; tampoco eliminar un rango con citas futuras.
- Un paciente nunca ve ni modifica citas ajenas (RLS + validación en las RPC).

## 5. Estructura del repositorio

```
app/                    Aplicación web (abrir app/index.html con Live Server)
  js/supabase/cliente.js  Conexión a Supabase (único punto de conexión)
  js/supabase/credenciales.js  GENERADO desde .env con `npm run configurar` (no se sube a Git)
  js/config.js          Constantes no sensibles (zona horaria, versión)
  js/api.js             Envoltorios de llamadas y manejo de errores
  js/app.js             Sesión, enrutador por hash y menú por rol
  js/vistas/*.js        Vistas: auth, paciente, medico, admin, agenda-gestion
supabase/               SQL: 01 esquema, 02 funciones, 03 seguridad, 04 semilla, 05 roles
  instalar_todo.sql     01+02+03+04 concatenados (generado; no editar a mano)
  pruebas/              Pruebas de caja blanca de las reglas (63 aserciones; limpia lo que crea)
tests/selenium/         Automatización WebDriver (Mocha + mochawesome); lee el .env de la raíz
scripts/                configurar-supabase.mjs (genera credenciales), verificar-conexion.mjs (prueba la conexión real)
.env.example            Plantilla de variables: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, cuentas de prueba, BASE_URL
vercel.json             Build de Vercel: genera credenciales desde sus variables de entorno
docs/                   Documentación de calidad (fuente para el informe)
```

## 6. Convenciones

- IDs: `F##` (catálogo) → `RF##` → `CP-##` (caso de prueba) → `DEF-##` (defecto). `RNF##` para no funcionales.
  `SQL-##` son las aserciones de `supabase/pruebas/pruebas_reglas.sql`.
- Mismo ID en código, docs, matriz, informe y PPT. Si se agrega un CP o DEF, actualizar la matriz.
- `data-testid` en todo elemento que use Selenium. No renombrarlos sin actualizar `tests/selenium`.
- Mensajes al usuario en español, redactados en las RPC (`raise exception '...'`).
- Commits en español, en imperativo: `Agrega bloqueo de horarios (F29)`.
- Si se cambia un `.sql` de 01–04, regenerar `instalar_todo.sql`.

## 7. Reglas de honestidad (obligatorias para el informe)

1. **Nunca inventar** resultados, defectos, métricas ni evidencias. Lo no ejecutado se marca
   `No ejecutado` o `[PENDIENTE: ejecutar CP-##]`.
2. Distinguir siempre **hecho** vs **propuesto** (lo exige la docente en 3.1, 5.2 y la exposición).
3. La verificación que hizo el equipo de desarrollo en un entorno **simulado** (Postgres local que imita
   Supabase) no reemplaza la ejecución oficial en Supabase: se reporta como verificación previa.
4. La teoría (McCall, Boehm, FURPS, ISO 25010, CMMI, ISO 12207, ISO 9001, ISO 14764) siempre aplicada a
   ESTE sistema con ejemplos concretos del repositorio.
5. Datos 100 % ficticios. Nada de datos clínicos reales.

## 8. Estado actual

Ver `docs/00-registro-de-cambios.md` (historial) y `docs/06-matriz-trazabilidad.md` (estado por funcionalidad).

Pendiente inmediato:
1. Crear el proyecto en Supabase, ejecutar `supabase/instalar_todo.sql` y `supabase/pruebas/pruebas_reglas.sql`.
2. Completar `.env`, `npm run configurar`, `npm run verificar`; crear cuentas de prueba y asignar roles (`05_asignar_roles.sql`).
3. Ejecutar los CP manuales y Selenium contra Supabase; registrar resultados reales y evidencias.
4. Confirmar en Supabase los defectos del código base (DEF-01 a DEF-04).
5. Informe (capítulos 1–6) y presentación, usando `docs/` como fuente.

## 9. Cómo trabajar con un asistente de IA en este repo

- Pedirle que lea este archivo y `docs/` antes de proponer cambios.
- Para el informe: usar `docs/02-requisitos.md`, `03`, `04`, `05`, `06` como fuente; no inventar datos.
- Para código: respetar DEC-04 (escrituras solo por RPC) y DEC-06 (hora de Lima); agregar prueba SQL y/o Selenium
  por cada regla nueva.
