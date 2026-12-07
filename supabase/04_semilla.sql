-- =====================================================================
-- CLÍNICA VIDA · 04_semilla.sql
-- Datos FICTICIOS de prueba. Idempotente: puede ejecutarse varias veces.
-- =====================================================================

-- F30 · Parámetros iniciales (configurables desde el panel de administración)
insert into public.configuracion (clave, valor, descripcion) values
  ('anticipacion_min_reserva_min', 120, 'Minutos mínimos de anticipación para reservar o reprogramar hacia un turno'),
  ('horizonte_max_reserva_dias',    30, 'Días máximos hacia adelante en que se puede reservar'),
  ('anticipacion_min_cambio_horas', 24, 'Horas mínimas antes de la cita para cancelarla o reprogramarla'),
  ('max_reprogramaciones',           2, 'Número máximo de reprogramaciones por cita')
on conflict (clave) do nothing;

insert into public.especialidades (nombre, descripcion) values
  ('Medicina general', 'Atención médica integral y preventiva.'),
  ('Pediatría',        'Atención de niñas, niños y adolescentes.'),
  ('Cardiología',      'Evaluación y cuidado del corazón.'),
  ('Dermatología',     'Cuidado de la piel, cabello y uñas.')
on conflict (nombre) do nothing;

-- Especialidad inactiva para probar que no se muestra
insert into public.especialidades (nombre, descripcion, activa) values
  ('Traumatología', 'Especialidad temporalmente inactiva (dato de prueba).', false)
on conflict (nombre) do nothing;

insert into public.medicos (nombre_completo, especialidad_id)
select v.nombre, e.id
from (values
  ('Dra. Ana Pérez Salas',      'Medicina general'),
  ('Dr. Luis Ramírez Quispe',   'Medicina general'),
  ('Dra. Carla Torres Mendoza', 'Pediatría'),
  ('Dr. Miguel Rojas Huamán',   'Cardiología'),
  ('Dra. Sofía Vargas León',    'Dermatología'),
  ('Dr. Jorge Castillo Ríos',   'Traumatología')
) as v(nombre, especialidad)
join public.especialidades e on e.nombre = v.especialidad
where not exists (select 1 from public.medicos m where m.nombre_completo = v.nombre);

-- Médico inactivo para probar que no se muestra
insert into public.medicos (nombre_completo, especialidad_id, activo)
select 'Dr. Raúl Medina Paz (inactivo)', e.id, false
from public.especialidades e
where e.nombre = 'Cardiología'
  and not exists (select 1 from public.medicos m where m.nombre_completo = 'Dr. Raúl Medina Paz (inactivo)');

-- F16 · Disponibilidad semanal inicial
-- (dia_semana: 1 = lunes ... 7 = domingo)
insert into public.disponibilidad (medico_id, dia_semana, hora_inicio, hora_fin)
select m.id, v.dia, v.ini::time, v.fin::time
from (values
  -- Ana Pérez: lunes a viernes, mañana y tarde
  ('Dra. Ana Pérez Salas', 1, '08:00', '12:00'), ('Dra. Ana Pérez Salas', 1, '14:00', '18:00'),
  ('Dra. Ana Pérez Salas', 2, '08:00', '12:00'), ('Dra. Ana Pérez Salas', 2, '14:00', '18:00'),
  ('Dra. Ana Pérez Salas', 3, '08:00', '12:00'), ('Dra. Ana Pérez Salas', 3, '14:00', '18:00'),
  ('Dra. Ana Pérez Salas', 4, '08:00', '12:00'), ('Dra. Ana Pérez Salas', 4, '14:00', '18:00'),
  ('Dra. Ana Pérez Salas', 5, '08:00', '12:00'), ('Dra. Ana Pérez Salas', 5, '14:00', '18:00'),
  -- Luis Ramírez: lunes a sábado, mañanas
  ('Dr. Luis Ramírez Quispe', 1, '08:00', '13:00'), ('Dr. Luis Ramírez Quispe', 2, '08:00', '13:00'),
  ('Dr. Luis Ramírez Quispe', 3, '08:00', '13:00'), ('Dr. Luis Ramírez Quispe', 4, '08:00', '13:00'),
  ('Dr. Luis Ramírez Quispe', 5, '08:00', '13:00'), ('Dr. Luis Ramírez Quispe', 6, '08:00', '12:00'),
  -- Carla Torres: lunes, miércoles y viernes por la tarde
  ('Dra. Carla Torres Mendoza', 1, '15:00', '19:00'), ('Dra. Carla Torres Mendoza', 3, '15:00', '19:00'),
  ('Dra. Carla Torres Mendoza', 5, '15:00', '19:00'),
  -- Miguel Rojas: martes y jueves
  ('Dr. Miguel Rojas Huamán', 2, '09:00', '13:00'), ('Dr. Miguel Rojas Huamán', 4, '09:00', '13:00'),
  -- Sofía Vargas: sin disponibilidad cargada (para probar F06 "sin horarios" y F16 desde cero)
  -- Jorge Castillo: especialidad inactiva
  ('Dr. Jorge Castillo Ríos', 1, '08:00', '12:00')
) as v(medico, dia, ini, fin)
join public.medicos m on m.nombre_completo = v.medico
where not exists (
  select 1 from public.disponibilidad d
  where d.medico_id = m.id and d.dia_semana = v.dia and d.hora_inicio = v.ini::time);
