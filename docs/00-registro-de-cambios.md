# Registro de cambios y control de versiones

Evidencia para ISO 9001 (control documental, gestión de cambios) y para la sección 3.3 del informe.
Regla: todo cambio de alcance, de reglas de negocio o de diseño se registra aquí **antes** de implementarse.
El historial detallado de cada archivo está en los commits de Git.

## Historial de versiones

| Versión | Fecha | Autor | Descripción |
|---------|-------|-------|-------------|
| 0.2.1 | 2026-12-08 | Martín García (desarrollo, con asistencia de IA) | Corrige DEF-08 (búsqueda de citas recargaba la página si se pulsaba Buscar durante la carga inicial). |
| 0.2.0 | 2026-12-06 | Martín García (desarrollo, con asistencia de IA) | Conexión real a Supabase: módulo `app/js/supabase/cliente.js`, credenciales desde `.env`/variables de entorno, scripts `npm run configurar` y `npm run verificar`, `vercel.json`. Selenium usa el `.env` de la raíz. |
| 0.1.0 | 2026-12-06 | Martín García (desarrollo, con asistencia de IA) | Versión inicial: esquema SQL, funciones de negocio, RLS, datos semilla, interfaz web por roles, 63 pruebas SQL de caja blanca, 19 pruebas Selenium y documentación base. |

## Decisiones y cambios de alcance

| ID | Fecha | Tipo | Descripción | Motivo | Aprobación |
|----|-------|------|-------------|--------|------------|
| CAM-01 | 2026-12-06 | Alcance | Selección inicial propuesta: F02, F04, F05, F06, F07, F08, F09, F10, F11, F30 (22 pts). | Flujo completo del paciente. | Interna (no se presentó) |
| CAM-02 | 2026-12-06 | Alcance | Se reemplaza la selección por F06, F07, F08, F11, F12, F13, F16, F17, F29, F30 (25 pts). | Al revisar el código base se verificó que ya implementaba F02, F04, F05, F07, F08, F09 y F10. Se prioriza demostrar implementación propia. | Equipo. La docente indicó en clase que solo se debía elegir; queda registrado aquí. |
| CAM-03 | 2026-12-06 | Diseño | Se construye la aplicación desde cero en lugar de adaptar el código base. | El código base presenta defectos de integridad (DEF-01 a DEF-04) y su modelo no soporta disponibilidad, bloqueos ni reprogramación. | Equipo. Pendiente: informar a la docente. |
| CAM-04 | 2026-12-06 | Regla de negocio | Valores iniciales: anticipación de reserva 120 min, horizonte 30 días, cancelación/reprogramación hasta 24 h antes, máximo 2 reprogramaciones. Configurables por el administrador. | Necesarios para especificar F30 y sus criterios de aceptación. | Equipo de desarrollo. Pendiente: validación del equipo completo. |
| CAM-05 | 2026-12-06 | Diseño | `horarios_disponibles` devuelve dos columnas (`hora`, `hora_texto`). | Con una sola columna, la API puede devolver valores sueltos en lugar de objetos y la interfaz mostraba turnos vacíos (DEF-06). | Equipo de desarrollo |
| CAM-06 | 2026-12-06 | Diseño | La agenda del médico excluye citas canceladas. | Una cita cancelada ya no ocupa la agenda (DEF-05). | Equipo de desarrollo |
| CAM-08 | 2026-12-08 | Corrección | `vistaMisCitas` / `vistaAdminCitas`: eventos conectados antes de la carga inicial; `tablaCitas` ignora respuestas obsoletas (DEF-08). | Defecto detectado por Selenium en el entorno oficial. | Equipo de desarrollo |
| CAM-07 | 2026-12-06 | Configuración | Las credenciales salen del código y pasan a `.env` / variables de entorno, con validación que rechaza claves secretas (DEC-09). | Control de configuración y seguridad (RNF01). | Equipo de desarrollo |

## Verificaciones realizadas por el equipo de desarrollo

Las de 2026-12-06 se hicieron en un **entorno simulado** (PostgreSQL 16 local con un esquema `auth`
que imita a Supabase, y una API simulada para la interfaz). **No reemplazan** la ejecución oficial de los
casos de prueba en Supabase, que se registrará en `docs/04-casos-de-prueba.md`.

| Fecha | Verificación | Resultado |
|-------|--------------|-----------|
| 2026-12-06 | Instalación de `instalar_todo.sql` en base limpia (2 veces, para probar que es repetible) | Sin errores |
| 2026-12-06 | `supabase/pruebas/pruebas_reglas.sql` (63 aserciones) | 63/63 OK, tras corregir DEF-05 |
| 2026-12-06 | Recorrido de interfaz en navegador (Chrome sin ventana) con los 3 roles | OK, sin errores de consola, tras corregir DEF-06 |
| 2026-12-06 | Suite Selenium (19 casos) contra la API simulada | 1.ª corrida: 18/19 (falla del script, no de la app: ver lección L-03). 2.ª y 3.ª corrida: 19/19 |
| 2026-12-07 | **Entorno real.** `npm run verificar` contra el proyecto Supabase (griacqdtavtdsdtljbmw) con la clave publishable y la cuenta paciente1 | 20/20 comprobaciones OK (ver `docs/evidencias/2026-12-07_verificacion-conexion.txt`) |
| 2026-12-08 | **Entorno real.** Primera corrida Selenium (compañero QA), 20:16–20:17, 62 s | 19 pruebas: 12 aprobadas, 1 fallida (CP-20 → DEF-08), 6 no ejecutadas (falló la preparación de la suite de administración). Reporte en `docs/evidencias/selenium/2026-12-08/`. |
| 2026-12-08 | Reproducción y corrección de DEF-08 (entorno local con latencia simulada) | Antes: recarga y sin mensaje. Después: mensaje visible. Prueba de extremo a extremo: sin regresiones. |

## Lecciones registradas durante el desarrollo (insumo para 5.4)

| ID | Situación | Aprendizaje |
|----|-----------|-------------|
| L-01 | El script SQL base tenía `\n` literales que impiden crear el índice único de doble reserva. | Un control crítico (índice único) debe tener una prueba que verifique que existe y funciona; no basta con leer el script. |
| L-02 | Una función con una sola columna de salida se serializaba distinto de lo esperado. | Las pruebas de extremo a extremo detectan problemas de integración que las pruebas de la base de datos no ven. |
| L-03 | La prueba CP-06 falló porque `driver.get()` a la misma URL no recarga la página. | Las pruebas automatizadas también tienen defectos; cada prueba debe partir de un estado limpio e independiente. |
| L-06 | La primera corrida de Selenium encontró un defecto (DEF-08) que no apareció en las pruebas manuales ni en el entorno simulado, porque depende de la velocidad real de la red; y 6 pruebas no se ejecutaron porque la cuenta admin aún no funcionaba. | La automatización detecta problemas de sincronización que una persona no reproduce; y antes de ejecutar hay que comprobar las precondiciones (cuentas y roles) con `npm run verificar`. |
| L-05 | Al crear las cuentas de prueba, Supabase respondió "email rate limit exceeded": con "Confirm email" activo, el correo integrado solo envía 2 correos por hora y las cuentas `@ejemplo.com` quedaron sin confirmar. Se desactivó la confirmación en el proyecto de pruebas y se confirmaron por SQL las cuentas ya creadas. | La configuración del entorno de pruebas también se planifica y documenta; las restricciones del proveedor son un riesgo del plan de pruebas, no un defecto del sistema. |
| L-04 | Los campos `<input type="date">` se comportan según el idioma del navegador al escribir con Selenium. | Para pruebas estables se fija el valor ISO por JavaScript y se documenta como limitación. |
