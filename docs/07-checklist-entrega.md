# Checklist de entrega (Anexo H) y de calidad

Marcar con `[x]` solo lo que esté **hecho y con evidencia**.

## Anexo H (oficial)

- [x] Las 10 funcionalidades seleccionadas suman entre 22 y 25 puntos (25). *Aprobación: la docente indicó elegir; registrado en CAM-02.*
- [x] Cada funcionalidad tiene un requisito funcional completo y un criterio de aceptación verificable (`02-requisitos.md`).
- [ ] Se implementaron **y demostraron** las funcionalidades comprometidas (falta la demostración en la URL publicada).
- [x] Se definieron al menos cinco RNF medibles (6 RNF).
- [x] Se elaboró la matriz de trazabilidad y el historial de versiones (`06`, `00`). *Actualizar con los resultados reales.*
- [ ] Se diseñaron al menos 10 casos de prueba (36 diseñados) **y se ejecutaron registrando resultados reales**.
- [ ] Se documentaron defectos reproducibles y recomendaciones vinculadas: 3 del sistema propio (DEF-05, 06, 08; DEF-08 hallado en el entorno oficial) + 5 del código base (*confirmar con la docente si acepta estos últimos*).
- [ ] Se automatizaron al menos cinco escenarios con Selenium y se entregó el código (código listo: 19 pruebas; **falta ejecución oficial y reporte**).
- [ ] Se incluyeron evidencias originales y legibles (`docs/evidencias/`, reporte mochawesome).
- [ ] El informe y la presentación son coherentes con el sistema realmente construido.

## Calidad del código (checklist interno)

- [x] RLS activo en todas las tablas; sin escrituras directas desde el cliente.
- [x] Reglas de negocio en el servidor (funciones RPC) y validadas también en la interfaz.
- [x] Fechas y horas evaluadas en hora de Lima.
- [x] Mensajes de error comprensibles y en español.
- [x] `data-testid` estables para la automatización.
- [x] Sin claves secretas en el repositorio (`.env` ignorado; solo clave anon en `config.js`).
- [x] Datos de semilla ficticios.
- [ ] `pruebas_reglas.sql` ejecutado en Supabase (captura).
- [ ] Revisión cruzada del código por el segundo desarrollador.
