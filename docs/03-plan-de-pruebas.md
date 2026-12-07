# Estrategia y plan de pruebas

## 1. Estrategia (sección 4.1)

| Tipo | Técnica | Sobre qué | Evidencia que se conserva |
|------|---------|-----------|---------------------------|
| **Estática** | Revisión de código y de scripts (lectura guiada por checklist: integridad, seguridad, zona horaria, validaciones). | Código base de la docente (`sistema_citas_medicas`) y SQL propio antes de ejecutarlo. | Hallazgos en `05-defectos.md` (DEF-01 a DEF-04, DEF-07). |
| **Estática** | Revisión de requisitos: cada RF con criterio Dado/Cuando/Entonces verificable. | `02-requisitos.md`. | Comentarios y versiones en Git. |
| **Dinámica · caja blanca** | Pruebas de las funciones de la base de datos con aserciones; cubren cada rama de validación (cada `raise exception`) y cada RPC. | `supabase/02_funciones.sql` y `03_seguridad.sql`. | Salida de `pruebas_reglas.sql` (SQL-01 a SQL-63). |
| **Dinámica · caja negra** | Partición de equivalencia (válido/ inválido), valores límite (24 h, 120 min, 30 días, 0–5 reprogramaciones, 300 caracteres) y transición de estados de la cita (`CONFIRMADA` → `CANCELADA` / reprogramada). | Las 10 funcionalidades, desde la interfaz. | Casos CP-01 a CP-36 con capturas. |
| **Dinámica · automatizada** | Selenium WebDriver (regresión de flujos clave, incluida la concurrencia de F08 con dos navegadores). | 9 de las 10 funcionalidades (F06, F07, F08, F11, F12, F13, F16, F29, F30). | Reporte HTML de mochawesome + capturas por caso. |
| **Dinámica · seguridad básica** | Acceso a datos ajenos por URL, acceso por rol, escritura directa a tablas. | RLS y funciones. | CP-17, CP-29, SQL-17, SQL-24, SQL-58, SQL-59. |

## 2. Plan de pruebas (sección 4.2)

| Elemento | Contenido |
|----------|-----------|
| **Objetivo** | Verificar que las 10 funcionalidades cumplen sus criterios de aceptación y RNF, e identificar defectos antes de la sustentación. |
| **Alcance (incluido)** | F06, F07, F08, F11, F12, F13, F16, F17, F29, F30, y las funciones de soporte que intervienen en sus flujos (inicio de sesión, cancelación). |
| **Exclusiones** | Funcionalidades no seleccionadas (F14, F15, F18–F28); pruebas de carga y estrés; envío de correos; recuperación de contraseña; pruebas en Safari/iOS. |
| **Tipos de prueba** | Funcionales (positivas, negativas, de validación), de seguridad básica, de integración (interfaz ↔ API ↔ BD), de regresión automatizada, de compatibilidad (RNF05), de rendimiento básico (RNF03). |
| **Ambiente** | App publicada en Vercel [PENDIENTE: URL] y local con Live Server; base de datos en Supabase (proyecto de pruebas) [PENDIENTE: región]; Windows 11. |
| **Navegadores** | Google Chrome [PENDIENTE: versión exacta, ver chrome://version] y Microsoft Edge [PENDIENTE: versión]; vista móvil de 375 px con DevTools. |
| **Datos de prueba** | Semilla `04_semilla.sql`: 5 especialidades (1 inactiva), 7 médicos (1 inactivo, 1 sin disponibilidad, 1 de especialidad inactiva), 22 rangos de disponibilidad. Cuentas ficticias: 2 pacientes, 1 médico, 1 admin. Ningún dato real. |
| **Herramientas** | VS Code, Supabase SQL Editor, Chrome DevTools, Selenium WebDriver 4 + Node.js + Mocha + mochawesome, Git/GitHub. |
| **Responsables** | [PENDIENTE: completar con los 4 integrantes] Diseño de casos: … · Ejecución manual: … · Automatización: … · Registro de defectos: … |
| **Cronograma** | [PENDIENTE: fechas] 1) Instalación y pruebas SQL · 2) Ejecución manual CP-01–CP-36 · 3) Ejecución Selenium · 4) Registro y corrección de defectos · 5) Regresión (re-ejecución completa) · 6) Consolidación para el informe. |
| **Criterios de entrada** | Script SQL instalado sin errores; `pruebas_reglas.sql` en verde; app publicada y accesible; cuentas de prueba con roles asignados. |
| **Criterios de salida** | 100 % de los CP ejecutados; 100 % de los CP de prioridad alta aprobados; 0 defectos críticos o altos abiertos en el sistema propio; Selenium ≥ 5 funcionalidades con ejecución demostrada; matriz de trazabilidad actualizada. |
| **Criterios de suspensión** | Caída de Supabase o de la URL publicada; defecto crítico que bloquee el flujo de reserva. Se reanuda tras corregir y volver a instalar. |
| **Riesgos** | (1) Plan gratuito de Supabase pausado por inactividad → reactivarlo antes de la sustentación. (2) Pruebas dependientes de la fecha (reglas de 24 h) → fechas calculadas dinámicamente en Selenium. (3) Confirmación de correo activa → desactivarla en el proyecto de pruebas. (4) Datos acumulados por ejecuciones repetidas → las pruebas cancelan lo que crean. (5) Diferencia de versión entre Chrome y ChromeDriver → Selenium Manager la resuelve; documentar la versión usada. (6) Límite de 2 correos/hora del correo integrado de Supabase con "Confirm email" activo → desactivado en el proyecto de pruebas (ocurrió el 2026-12-07, L-05). (7) Dos ejecuciones de Selenium al mismo tiempo con las mismas cuentas → coordinar quién ejecuta. |

## 3. Cómo registrar la ejecución

1. Ejecutar el caso exactamente con los pasos y datos de `04-casos-de-prueba.md`.
2. Escribir el **resultado obtenido real**, la fecha, el ejecutor y el estado (Aprobado / Fallido / Bloqueado / No ejecutado).
3. Guardar la captura en `docs/evidencias/CP-XX_<descripcion>.png` y referenciarla.
4. Si falla: registrar el defecto en `05-defectos.md` y vincularlo en la matriz.
5. No marcar como ejecutado un caso que solo fue diseñado.
