-- =====================================================================
-- CLÍNICA VIDA · pruebas_reglas.sql  (pruebas de caja blanca de la BD)
-- Verifica las reglas de negocio de las funciones RPC y la seguridad.
--
-- Cómo usar: Supabase > SQL Editor > pegar TODO > Run.
-- Resultado: una tabla con cada prueba (OK / FALLO) y una fila RESUMEN.
--
-- Aislamiento: crea sus propios usuarios y médicos de prueba
-- ("Prueba SQL ..."), no usa los de la semilla para escribir y elimina
-- todo lo que crea al terminar. Si una ejecución se interrumpe, la
-- siguiente limpia los restos al empezar. Puede ejecutarse varias veces.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Utilitarios
-- ---------------------------------------------------------------------
reset role;

create or replace function pg_temp.limpiar() returns void language plpgsql as $$
begin
  delete from public.citas where paciente_id in (select id from auth.users where email like '%@pruebas.clinicavida.test')
                             or medico_id in (select id from public.medicos where nombre_completo like '% Prueba SQL %');
  delete from public.excepciones_agenda where creado_por in (select id from auth.users where email like '%@pruebas.clinicavida.test');
  delete from public.bloqueos_horario  where creado_por in (select id from auth.users where email like '%@pruebas.clinicavida.test');
  delete from public.medicos where nombre_completo like '% Prueba SQL %';
  delete from auth.users where email like '%@pruebas.clinicavida.test';
end $$;

create or replace function pg_temp.como(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
end $$;

drop table if exists pg_temp.resultados;
create temp table resultados (n serial, id text, descripcion text, estado text, detalle text);
grant all on resultados to authenticated;
grant usage on sequence resultados_n_seq to authenticated;

create or replace function pg_temp.ok(p_id text, p_cond boolean, p_desc text) returns void language plpgsql as $$
begin
  insert into resultados (id, descripcion, estado, detalle)
  values (p_id, p_desc, case when p_cond then 'OK' else 'FALLO' end, case when p_cond then null else 'condición falsa' end);
end $$;

-- Ejecuta p_sql y exige que falle con un mensaje que contenga p_fragmento
create or replace function pg_temp.falla(p_id text, p_sql text, p_fragmento text, p_desc text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    insert into resultados (id, descripcion, estado, detalle)
    values (p_id, p_desc, case when position(p_fragmento in sqlerrm) > 0 then 'OK' else 'FALLO' end, sqlerrm);
    return;
  end;
  insert into resultados (id, descripcion, estado, detalle) values (p_id, p_desc, 'FALLO', 'no lanzó error');
end $$;

-- ---------------------------------------------------------------------
-- 1. Preparación (como administrador de BD)
-- ---------------------------------------------------------------------
select pg_temp.limpiar();

drop table if exists pg_temp.config_original;
create temp table config_original as select clave, valor from public.configuracion;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-00000000000a', 'paciente.a@pruebas.clinicavida.test', '{"nombre_completo":"Paciente Prueba A"}'),
  ('b0000000-0000-4000-8000-00000000000b', 'paciente.b@pruebas.clinicavida.test', '{"nombre_completo":"Paciente Prueba B"}'),
  ('c0000000-0000-4000-8000-00000000000c', 'medico@pruebas.clinicavida.test',     '{"nombre_completo":"Médico Prueba"}'),
  ('d0000000-0000-4000-8000-00000000000d', 'admin@pruebas.clinicavida.test',      '{"nombre_completo":"Admin Prueba"}');
update public.perfiles set rol = 'medico' where id = 'c0000000-0000-4000-8000-00000000000c';
update public.perfiles set rol = 'admin'  where id = 'd0000000-0000-4000-8000-00000000000d';

-- Médicos exclusivos de la prueba
insert into public.medicos (nombre_completo, especialidad_id, perfil_id)
select v.n, e.id, v.p from (values
  ('Dr. Prueba SQL Uno',   'Medicina general', 'c0000000-0000-4000-8000-00000000000c'::uuid),
  ('Dr. Prueba SQL Dos',   'Medicina general', null),
  ('Dra. Prueba SQL Tres', 'Dermatología',     null)) v(n, esp, p)
join public.especialidades e on e.nombre = v.esp;

insert into public.disponibilidad (medico_id, dia_semana, hora_inicio, hora_fin)
select m.id, 1, v.i::time, v.f::time from public.medicos m,
  (values ('Dr. Prueba SQL Uno','08:00','12:00'), ('Dr. Prueba SQL Uno','14:00','18:00'), ('Dr. Prueba SQL Dos','08:00','13:00')) v(n, i, f)
where m.nombre_completo = v.n;

drop table if exists pg_temp.ids;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
insert into ids select 'uno',    id from public.medicos where nombre_completo = 'Dr. Prueba SQL Uno';
insert into ids select 'dos',    id from public.medicos where nombre_completo = 'Dr. Prueba SQL Dos';
insert into ids select 'tres',   id from public.medicos where nombre_completo = 'Dra. Prueba SQL Tres';
insert into ids select 'inact',  id from public.medicos where nombre_completo like 'Dr. Raúl Medina%';
insert into ids select 'trauma', id from public.medicos where nombre_completo = 'Dr. Jorge Castillo Ríos';

-- Fechas: próximo lunes con margen > 48 h y el siguiente
drop table if exists pg_temp.f;
create temp table f as
select min(d)::date as lunes1, (min(d)::date + 7) as lunes2
from generate_series(public.ahora_lima()::date + 3, public.ahora_lima()::date + 10, interval '1 day') d
where extract(isodow from d) = 1;
grant select on f to authenticated;

set role authenticated;

-- ---------------------------------------------------------------------
-- 2. Pruebas
-- ---------------------------------------------------------------------
-- Registro (soporte)
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select pg_temp.ok('SQL-01', (select rol from public.perfiles where id = auth.uid()) = 'paciente', 'el registro crea perfil con rol paciente');

-- F06 · Horarios disponibles
select pg_temp.ok('SQL-02', (select count(*) from public.horarios_disponibles((select v from ids where k='uno'), (select lunes1 from f))) = 16,
  'médico con 08-12 y 14-18 tiene 16 turnos libres');
select pg_temp.ok('SQL-03', (select count(*) from public.horarios_disponibles((select v from ids where k='tres'), (select lunes1 from f))) = 0,
  'médico sin disponibilidad devuelve 0 turnos');
select pg_temp.ok('SQL-04', (select count(*) from public.horarios_disponibles((select v from ids where k='inact'), (select lunes1 from f))) = 0,
  'médico inactivo devuelve 0 turnos');
select pg_temp.ok('SQL-05', (select count(*) from public.horarios_disponibles((select v from ids where k='trauma'), (select lunes1 from f))) = 0,
  'médico de especialidad inactiva devuelve 0 turnos');
select pg_temp.falla('SQL-06', format('select * from public.horarios_disponibles(%L, %L)', (select v from ids where k='uno'), public.ahora_lima()::date - 1),
  'ya pasó', 'consultar fecha pasada');
select pg_temp.falla('SQL-07', format('select * from public.horarios_disponibles(%L, %L)', (select v from ids where k='uno'), public.ahora_lima()::date + 31),
  'hasta 30 días', 'consultar más allá del horizonte');

-- F07 · Reservar
insert into ids select 'cita1', public.reservar_cita((select v from ids where k='uno'), (select lunes1 from f), '09:00', 'Control general');
select pg_temp.ok('SQL-08', (select estado from public.citas where id = (select v from ids where k='cita1')) = 'CONFIRMADA', 'reserva válida queda CONFIRMADA');
select pg_temp.ok('SQL-09', (select count(*) from public.horarios_disponibles((select v from ids where k='uno'), (select lunes1 from f))) = 15,
  'el turno reservado deja de figurar como disponible (F06)');
select pg_temp.falla('SQL-10', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='uno'), (select lunes1 from f), '12:30'),
  'no atiende en ese día u horario', 'reservar fuera del rango de disponibilidad');
select pg_temp.falla('SQL-11', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='uno'), (select lunes1 from f), '09:15'),
  'en punto o y media', 'reservar hora que no es múltiplo de 30 min');
select pg_temp.falla('SQL-12', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='inact'), (select lunes1 from f), '09:00'),
  'no está disponible', 'reservar con médico inactivo');
select pg_temp.falla('SQL-13', format('select public.reservar_cita(%L, %L, %L, %L)', (select v from ids where k='uno'), (select lunes1 from f), '10:00', repeat('x', 301)),
  '300 caracteres', 'motivo demasiado largo');
select pg_temp.falla('SQL-14', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='dos'), (select lunes1 from f), '09:00'),
  'Ya tienes otra cita', 'mismo paciente, dos citas a la misma hora');

-- F08 · Prevenir doble reserva
select pg_temp.como('b0000000-0000-4000-8000-00000000000b');
select pg_temp.falla('SQL-15', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='uno'), (select lunes1 from f), '09:00'),
  'ya fue reservado', 'segundo paciente intenta el mismo médico/fecha/hora');
reset role;
select pg_temp.falla('SQL-16', format('insert into public.citas (paciente_id, medico_id, fecha, hora) values (%L, %L, %L, %L)',
  'b0000000-0000-4000-8000-00000000000b', (select v from ids where k='uno'), (select lunes1 from f), '09:00'),
  'citas_turno_unico_activo', 'índice único impide doble reserva incluso con INSERT directo');
set role authenticated;
select pg_temp.falla('SQL-17', format('insert into public.citas (paciente_id, medico_id, fecha, hora) values (%L, %L, %L, %L)',
  'b0000000-0000-4000-8000-00000000000b', (select v from ids where k='uno'), (select lunes1 from f), '15:00'),
  'permission denied', 'un paciente no puede insertar citas directo (debe usar la RPC)');

-- F30 · Anticipación y horizonte
select pg_temp.falla('SQL-18', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='uno'), public.ahora_lima()::date - 7, '09:00'),
  'ya pasó', 'reservar en fecha pasada');
select pg_temp.falla('SQL-19', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='uno'),
  (select min(d)::date from generate_series(public.ahora_lima()::date + 31, public.ahora_lima()::date + 40, interval '1 day') d where extract(isodow from d) = 1), '09:00'),
  'hasta 30 días', 'reservar más allá del horizonte de 30 días');
reset role;
update public.configuracion set valor = 60 * 24 * 30 where clave = 'anticipacion_min_reserva_min';
set role authenticated;
select pg_temp.falla('SQL-20', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='uno'), (select lunes1 from f), '15:00'),
  'minutos de anticipación', 'reservar sin la anticipación mínima configurada');
reset role;
update public.configuracion c set valor = o.valor from config_original o where o.clave = c.clave and c.clave = 'anticipacion_min_reserva_min';
set role authenticated;

-- F12 · Detalle
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select pg_temp.ok('SQL-21', (public.detalle_cita((select v from ids where k='cita1')) ->> 'medico') = 'Dr. Prueba SQL Uno', 'el dueño ve el detalle de su cita');
select pg_temp.ok('SQL-22', jsonb_array_length(public.detalle_cita((select v from ids where k='cita1')) -> 'historial') = 1, 'el detalle incluye historial (CREADA)');
select pg_temp.como('b0000000-0000-4000-8000-00000000000b');
select pg_temp.falla('SQL-23', format('select public.detalle_cita(%L)', (select v from ids where k='cita1')),
  'No se encontró', 'otro paciente no puede ver el detalle');
select pg_temp.ok('SQL-24', (select count(*) from public.citas) = 0, 'RLS: el paciente B no ve citas ajenas en la tabla');

-- F11 · Reprogramar
select pg_temp.falla('SQL-25', format('select public.reprogramar_cita(%L, %L, %L)', (select v from ids where k='cita1'), (select lunes2 from f), '10:00'),
  'No se encontró', 'otro paciente no puede reprogramar');
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select public.reprogramar_cita((select v from ids where k='cita1'), (select lunes2 from f), '10:00');
select pg_temp.ok('SQL-26', (select fecha = (select lunes2 from f) and hora = '10:00' and reprogramaciones = 1 from public.citas where id = (select v from ids where k='cita1')),
  'reprogramación válida cambia fecha/hora y cuenta 1');
select pg_temp.ok('SQL-27', (select count(*) from public.horarios_disponibles((select v from ids where k='uno'), (select lunes1 from f))) = 16,
  'el turno anterior se libera tras reprogramar');
select pg_temp.falla('SQL-28', format('select public.reprogramar_cita(%L, %L, %L)', (select v from ids where k='cita1'), (select lunes2 from f), '10:00'),
  'distinta a la actual', 'reprogramar al mismo turno');
select pg_temp.como('b0000000-0000-4000-8000-00000000000b');
insert into ids select 'citaB', public.reservar_cita((select v from ids where k='uno'), (select lunes2 from f), '11:00', null);
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select pg_temp.falla('SQL-29', format('select public.reprogramar_cita(%L, %L, %L)', (select v from ids where k='cita1'), (select lunes2 from f), '11:00'),
  'ya fue reservado', 'reprogramar a un turno ocupado');
select public.reprogramar_cita((select v from ids where k='cita1'), (select lunes2 from f), '11:30');
select pg_temp.falla('SQL-30', format('select public.reprogramar_cita(%L, %L, %L)', (select v from ids where k='cita1'), (select lunes2 from f), '08:00'),
  'máximo de', 'superar el máximo de reprogramaciones');

-- F30 · Regla de cancelación (cita dentro de 24 h, insertada directamente para simularla)
reset role;
with nueva as (
  insert into public.citas (paciente_id, medico_id, fecha, hora)
  values ('a0000000-0000-4000-8000-00000000000a', (select v from ids where k='dos'),
          (public.ahora_lima() + interval '5 hours')::date,
          date_trunc('hour', public.ahora_lima() + interval '5 hours')::time)
  returning id)
insert into ids select 'cercana', id from nueva;
set role authenticated;
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select pg_temp.falla('SQL-31', format('select public.cancelar_cita(%L)', (select v from ids where k='cercana')),
  'horas de anticipación', 'cancelar con menos de 24 h');
select pg_temp.falla('SQL-32', format('select public.reprogramar_cita(%L, %L, %L)', (select v from ids where k='cercana'), (select lunes2 from f), '08:30'),
  'horas de anticipación', 'reprogramar con menos de 24 h');
select pg_temp.ok('SQL-33', (public.detalle_cita((select v from ids where k='cercana')) ->> 'puede_cancelar')::boolean = false, 'el detalle indica que ya no se puede cancelar');
select public.cancelar_cita((select v from ids where k='cita1'));
select pg_temp.ok('SQL-34', (select estado from public.citas where id = (select v from ids where k='cita1')) = 'CANCELADA', 'cancelar con más de 24 h funciona');
select pg_temp.falla('SQL-35', format('select public.cancelar_cita(%L)', (select v from ids where k='cita1')),
  'Solo se pueden cancelar citas confirmadas', 'cancelar una cita ya cancelada');

-- F13 · Buscar citas
select pg_temp.ok('SQL-36', (select count(*) from public.buscar_citas(null, null, 'CANCELADA')) = 1, 'filtro por estado CANCELADA (paciente A)');
select pg_temp.ok('SQL-37', (select count(*) from public.buscar_citas(null, null, null)) = 2, 'paciente A ve solo sus 2 citas');
select pg_temp.falla('SQL-38', 'select * from public.buscar_citas(current_date + 5, current_date)', 'no puede ser posterior', 'rango de fechas invertido');
select pg_temp.falla('SQL-39', 'select * from public.buscar_citas(null, null, ''PERDIDA'')', 'Estado no válido', 'estado inexistente');
select pg_temp.como('d0000000-0000-4000-8000-00000000000d');
select pg_temp.ok('SQL-40', (select count(*) from public.buscar_citas(null, null, null) b
                             where b.paciente in ('Paciente Prueba A', 'Paciente Prueba B')) = 3, 'admin ve las citas de todos los pacientes');

-- F17 · Agenda del médico
select pg_temp.como('c0000000-0000-4000-8000-00000000000c');
select pg_temp.ok('SQL-41', (select count(*) from public.agenda_medico((select lunes2 from f))) = 1, 'la agenda del médico excluye canceladas (1 activa)');
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select pg_temp.falla('SQL-42', format('select * from public.agenda_medico(%L)', (select lunes2 from f)), 'No autorizado', 'un paciente no accede a la agenda');

-- F16 · Disponibilidad y excepciones
select pg_temp.falla('SQL-43', format('select public.agregar_disponibilidad(%L, 6::smallint, %L, %L)', (select v from ids where k='tres'), '08:00', '12:00'),
  'No autorizado', 'un paciente no configura disponibilidad');
select pg_temp.como('d0000000-0000-4000-8000-00000000000d');
select public.agregar_disponibilidad((select v from ids where k='tres'), 1::smallint, '09:00', '11:00');
select pg_temp.ok('SQL-44', (select count(*) from public.horarios_disponibles((select v from ids where k='tres'), (select lunes1 from f))) = 4,
  'nueva disponibilidad genera 4 turnos de 30 min');
select pg_temp.falla('SQL-45', format('select public.agregar_disponibilidad(%L, 1::smallint, %L, %L)', (select v from ids where k='tres'), '10:30', '12:00'),
  'se superpone', 'rango superpuesto');
select pg_temp.falla('SQL-46', format('select public.agregar_disponibilidad(%L, 1::smallint, %L, %L)', (select v from ids where k='tres'), '15:00', '14:00'),
  'posterior a la hora de inicio', 'hora fin anterior a inicio');
select public.agregar_excepcion((select v from ids where k='tres'), (select lunes1 from f), 'Capacitación externa');
select pg_temp.ok('SQL-47', (select count(*) from public.horarios_disponibles((select v from ids where k='tres'), (select lunes1 from f))) = 0,
  'excepción de agenda elimina los turnos de ese día');
select pg_temp.falla('SQL-48', format('select public.agregar_excepcion(%L, %L, %L)', (select v from ids where k='uno'), (select lunes2 from f), 'Vacaciones'),
  'cita(s) confirmada(s) ese día', 'excepción en un día con citas confirmadas');
select pg_temp.como('c0000000-0000-4000-8000-00000000000c');
select pg_temp.falla('SQL-49', format('select public.agregar_disponibilidad(%L, 6::smallint, %L, %L)', (select v from ids where k='tres'), '08:00', '10:00'),
  'No autorizado', 'un médico no modifica la agenda de otro');
select pg_temp.ok('SQL-50', public.agregar_disponibilidad((select v from ids where k='uno'), 6::smallint, '08:00', '10:00') is not null,
  'el médico agrega disponibilidad a su propia agenda');

-- F29 · Bloquear horario
select pg_temp.como('d0000000-0000-4000-8000-00000000000d');
select public.bloquear_horario((select v from ids where k='uno'), (select lunes1 from f), '14:00', '16:00', 'Reunión de staff');
select pg_temp.ok('SQL-51', (select count(*) from public.horarios_disponibles((select v from ids where k='uno'), (select lunes1 from f))) = 12,
  'bloqueo de 2 h retira 4 turnos');
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select pg_temp.falla('SQL-52', format('select public.reservar_cita(%L, %L, %L)', (select v from ids where k='uno'), (select lunes1 from f), '14:30'),
  'bloqueado', 'reservar dentro de un intervalo bloqueado');
select pg_temp.como('d0000000-0000-4000-8000-00000000000d');
select pg_temp.falla('SQL-53', format('select public.bloquear_horario(%L, %L, %L, %L, %L)', (select v from ids where k='uno'), (select lunes1 from f), '15:00', '17:00', 'Otro'),
  'se superpone', 'bloqueo superpuesto');
select pg_temp.falla('SQL-54', format('select public.bloquear_horario(%L, %L, %L, %L, %L)', (select v from ids where k='uno'), (select lunes2 from f), '11:00', '12:00', 'Reunión'),
  'cita(s) confirmada(s)', 'bloquear un intervalo con citas confirmadas');
select public.desbloquear_horario((select b.id from public.bloqueos_horario b where b.medico_id = (select v from ids where k='uno') and b.activo));
select pg_temp.ok('SQL-55', (select count(*) from public.horarios_disponibles((select v from ids where k='uno'), (select lunes1 from f))) = 16,
  'al desbloquear se recuperan los turnos');

-- F30 · Configuración
select pg_temp.falla('SQL-56', 'select public.actualizar_configuracion(''max_reprogramaciones'', 9)', 'debe estar entre', 'valor fuera de rango');
select public.actualizar_configuracion('max_reprogramaciones', 3);
select pg_temp.ok('SQL-60', (select valor from public.configuracion where clave = 'max_reprogramaciones') = 3, 'admin actualiza un parámetro válido');

-- F16 · Eliminar disponibilidad / excepción
select pg_temp.falla('SQL-61', format('select public.eliminar_disponibilidad(%L)',
  (select id from public.disponibilidad where medico_id = (select v from ids where k='uno') and dia_semana = 1 and hora_inicio = '08:00')),
  'cita(s) confirmada(s) futuras', 'no se elimina un rango con citas confirmadas futuras');
select public.eliminar_excepcion((select id from public.excepciones_agenda where medico_id = (select v from ids where k='tres')));
select pg_temp.ok('SQL-62', (select count(*) from public.horarios_disponibles((select v from ids where k='tres'), (select lunes1 from f))) = 4,
  'al quitar la excepción se recuperan los turnos del día');
select public.eliminar_disponibilidad((select id from public.disponibilidad where medico_id = (select v from ids where k='tres') and dia_semana = 1));
select pg_temp.ok('SQL-63', (select count(*) from public.horarios_disponibles((select v from ids where k='tres'), (select lunes1 from f))) = 0,
  'al eliminar el único rango el médico queda sin turnos');

-- Seguridad
select pg_temp.como('a0000000-0000-4000-8000-00000000000a');
select pg_temp.falla('SQL-57', 'select public.actualizar_configuracion(''max_reprogramaciones'', 4)', 'Solo el administrador', 'paciente no modifica configuración');
select pg_temp.falla('SQL-58', 'select public._validar_turno(null, null, null)', 'permission denied', 'funciones internas no son invocables por clientes');
select pg_temp.falla('SQL-59', 'update public.perfiles set rol = ''admin'' where id = auth.uid()', 'permission denied', 'un paciente no puede cambiarse el rol');

-- ---------------------------------------------------------------------
-- 3. Limpieza y resultados
-- ---------------------------------------------------------------------
reset role;
select pg_temp.como(null);
update public.configuracion c set valor = o.valor from config_original o where o.clave = c.clave;
select pg_temp.limpiar();

select id, descripcion, estado, detalle from resultados
union all
select 'RESUMEN',
       format('%s de %s pruebas OK', count(*) filter (where estado = 'OK'), count(*)),
       case when bool_and(estado = 'OK') then 'TODAS LAS PRUEBAS SQL PASARON' else 'HAY PRUEBAS FALLIDAS' end,
       null
from resultados
order by 1;
