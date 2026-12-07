# Clínica Vida — Sistema web de gestión de citas médicas

Prototipo académico del curso **Calidad de Software** (USIL). Datos 100 % ficticios.
Contexto completo, decisiones y reglas: [`CLAUDE.md`](CLAUDE.md).

**Funcionalidades seleccionadas (25 pts):** F06, F07, F08, F11, F12, F13, F16, F17, F29, F30 —
detalle en [`docs/01-catalogo-funcionalidades.md`](docs/01-catalogo-funcionalidades.md).

**Tecnologías:** HTML, CSS, JavaScript (módulos ES) · Supabase (PostgreSQL, Auth, RLS) · Selenium WebDriver (Node.js).

---

## 1. Crear la base de datos en Supabase

1. Crea un proyecto en <https://supabase.com> (región cercana a Perú si está disponible).
2. **SQL Editor → New query**, pega todo `supabase/instalar_todo.sql` y pulsa **Run**.
   Debe terminar sin errores. En *Table Editor* aparecerán: `perfiles`, `especialidades`, `medicos`,
   `disponibilidad`, `excepciones_agenda`, `bloqueos_horario`, `citas`, `historial_citas`, `configuracion`.
3. (Recomendado) **Pruebas de la base de datos:** en una nueva query pega `supabase/pruebas/pruebas_reglas.sql`
   y ejecútalo (si Supabase advierte que la consulta tiene `DELETE`, confirma: solo borra los datos de prueba
   que el propio script crea). El resultado es una tabla con 63 pruebas y una fila `RESUMEN` que debe decir
   `TODAS LAS PRUEBAS SQL PASARON`. Usa usuarios y médicos de prueba propios y los elimina al terminar.
   Guarda una captura: es evidencia de pruebas de caja blanca.
4. **Authentication → Sign In / Providers → Email:** para el entorno de pruebas desactiva
   *Confirm email*; así las cuentas ficticias pueden ingresar sin abrir un correo.
   (Si se deja activo, cada cuenta debe confirmarse por correo antes del primer inicio de sesión.)

## 2. Conectar la aplicación con Supabase (conexión real)

La conexión vive en **`app/js/supabase/cliente.js`**. Las credenciales no se escriben a mano en el código:
van en un archivo **`.env`** en la raíz y el script `npm run configurar` genera
`app/js/supabase/credenciales.js` (ambos archivos están en `.gitignore`).

### 2.1 Dónde obtener los datos en Supabase

| Variable en `.env` | Dónde está en el panel de Supabase | Forma |
|--------------------|------------------------------------|-------|
| `SUPABASE_URL` | Botón **Connect** (arriba del proyecto) o **Project Settings → Data API → Project URL** | `https://<ref de 20 letras>.supabase.co` (sin `/rest/v1`) |
| `SUPABASE_PUBLISHABLE_KEY` | Botón **Connect** o **Project Settings → API Keys → Publishable key**. Si solo ves claves *legacy*, usa la **anon public**. | `sb_publishable_...` (o la anon `eyJ...`) |

**No uses** la *Secret key* (`sb_secret_...`) ni la `service_role`: saltan la seguridad RLS. El script las rechaza.

### 2.2 Configurar y verificar (requiere Node.js 18+)

```bash
copy .env.example .env        # Windows (en Mac/Linux: cp .env.example .env)
# editar .env: SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY
npm run configurar            # genera app/js/supabase/credenciales.js
npm run verificar             # prueba la conexión REAL: clave, tablas, funciones, Auth
```

`npm run verificar` indica qué falta si algo no está listo (por ejemplo, "ejecuta instalar_todo.sql" o
"Confirm email está activado"). Cuando existan las cuentas de prueba y estén en `.env`, también inicia sesión
de verdad y comprueba el perfil, los datos semilla y la RLS.

## 3. Ejecutar localmente

```bash
npm run dev                   # configura y sirve la app en http://localhost:5500
```

También funciona con la extensión **Live Server** de VS Code (clic derecho en `app/index.html`), siempre que
antes hayas ejecutado `npm run configurar`. La app no funciona abriendo el archivo con doble clic (`file://`).

## 4. Cuentas y roles de prueba

1. Desde la web, crea (con *Crear cuenta*) estas cuentas ficticias, por ejemplo:
   - `paciente1.clinicavida@ejemplo.com`, `paciente2.clinicavida@ejemplo.com` (quedan como pacientes)
   - `admin.clinicavida@ejemplo.com`
   - `medico.ana@ejemplo.com`
2. En SQL Editor ejecuta `supabase/05_asignar_roles.sql` (ajusta los correos si usaste otros).
   Convierte la cuenta admin en administrador y vincula la cuenta del médico con *Dra. Ana Pérez Salas*.
3. Cierra sesión y vuelve a ingresar para ver el menú del rol.

| Rol | Menú |
|-----|------|
| Paciente | Reservar cita · Mis citas (buscar, detalle, reprogramar, cancelar) |
| Médico | Mi agenda · Disponibilidad y bloqueos (de su propia agenda) |
| Administrador | Citas · Agenda por médico · Disponibilidad y bloqueos · Reglas de citas |

## 5. Publicar (Vercel)

1. Sube el repositorio a GitHub (sin `.env`: ya está en `.gitignore`).
2. En <https://vercel.com>: *Add New → Project* y elige el repositorio. `vercel.json` ya define el build.
3. En *Settings → Environment Variables* agrega `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (mismos valores del `.env`).
4. *Deploy*. Durante el build se genera `credenciales.js` con esas variables. La URL pública es el
   "enlace funcional" que pide la docente.
5. En Supabase, **Authentication → URL Configuration → Site URL**: pon la URL de Vercel.

## 6. Pruebas automatizadas con Selenium

Requisitos: Node.js 18+ y Google Chrome instalado.

```bash
cd tests/selenium
npm install
npm run test:reporte      # usa BASE_URL y las cuentas de prueba del .env de la raíz
```

Con `BASE_URL=http://localhost:5500/` deja `npm run dev` corriendo en otra terminal; o apunta `BASE_URL` a la URL de Vercel.

- Genera `tests/selenium/reportes/reporte-selenium_<fecha>.html` con el resultado de cada caso y una
  captura por caso en `reportes/capturas/`. Ese reporte es la evidencia de ejecución.
- `HEADLESS=false` en `.env` muestra el navegador (útil para grabar video de la ejecución).
- Las pruebas crean citas en fechas a 4–12 días hábiles y las cancelan al terminar; el bloqueo y el rango
  de disponibilidad de prueba también se eliminan al final.
- 19 pruebas automatizadas que cubren 20 casos de prueba de 9 funcionalidades (F06, F07, F08, F11, F12, F13, F16, F29, F30). Ver `docs/04-casos-de-prueba.md`.

## 7. Documentación de calidad

| Archivo | Contenido |
|---------|-----------|
| `docs/00-registro-de-cambios.md` | Versiones, decisiones y cambios de alcance |
| `docs/01-catalogo-funcionalidades.md` | Las 10 funcionalidades y su justificación |
| `docs/02-requisitos.md` | RF01–RF10 (plantilla Anexo D) y RNF |
| `docs/03-plan-de-pruebas.md` | Estrategia y plan de pruebas |
| `docs/04-casos-de-prueba.md` | Casos de prueba (Anexo E) |
| `docs/05-defectos.md` | Registro de defectos (Anexo F) |
| `docs/06-matriz-trazabilidad.md` | Matriz F → RF → CP → DEF (Anexo G) |
| `docs/07-checklist-entrega.md` | Checklist de entrega (Anexo H) |

## Límites del prototipo

Prototipo académico: no almacena historias clínicas ni diagnósticos, no envía correos/SMS, la asignación
de roles es manual por SQL y no tiene monitoreo ni copias de seguridad propias. Para uso real se requeriría
revisión de seguridad, políticas de privacidad (Ley N.° 29733) y pruebas de carga.
