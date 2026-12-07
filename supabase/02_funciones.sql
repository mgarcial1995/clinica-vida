-- =====================================================================
-- CLÍNICA VIDA · 02_funciones.sql
-- Reglas de negocio. Toda escritura de los usuarios pasa por estas
-- funciones (RPC); los clientes no pueden escribir directo en las tablas.
-- Todas las fechas/horas de negocio se evalúan en hora de Lima.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Utilitarios
-- ---------------------------------------------------------------------
create or replace function public.ahora_lima()
returns timestamp language sql stable set search_path = ''
as $$ select (pg_catalog.now() at time zone 'America/Lima')::timestamp(0) $$;

create or replace function public.rol_actual()
returns text language sql stable security definer set search_path = ''
as $$ select p.rol from public.perfiles p where p.id = auth.uid() $$;

create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select p.rol = 'admin' from public.perfiles p where p.id = auth.uid()), false) $$;

create or replace function public.medico_actual_id()
returns uuid language sql stable security definer set search_path = ''
as $$ select m.id from public.medicos m where m.perfil_id = auth.uid() $$;

create or replace function public.config_valor(p_clave text, p_defecto integer)
returns integer language sql stable security definer set search_path = ''
as $$ select coalesce((select c.valor from public.configuracion c where c.clave = p_clave), p_defecto) $$;

-- ¿El usuario actual puede gestionar la agenda de este médico? (admin o el propio médico)
create or replace function public._puede_gestionar_agenda(p_medico_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select public.es_admin() or (public.medico_actual_id() is not null and public.medico_actual_id() = p_medico_id) $$;

-- Formato hh:mm para mensajes
create or replace function public._hhmm(p time)
returns text language sql immutable set search_path = ''
as $$ select pg_catalog.to_char(p, 'HH24:MI') $$;

-- ---------------------------------------------------------------------
-- Registro: crea el perfil de paciente al crearse el usuario en Auth
-- ---------------------------------------------------------------------
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_nombre text := pg_catalog.btrim(coalesce(new.raw_user_meta_data ->> 'nombre_completo', ''));
begin
  if pg_catalog.char_length(v_nombre) < 3 then
    v_nombre := 'Paciente sin nombre';
  end if;
  insert into public.perfiles (id, nombre_completo, rol)
  values (new.id, pg_catalog.left(v_nombre, 120), 'paciente');
  return new;
end;
$$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
after insert on auth.users
for each row execute procedure public.crear_perfil_nuevo_usuario();

-- ---------------------------------------------------------------------
-- Validación central de un turno (usada por F07 y F11).
-- Lanza una excepción con mensaje para el usuario si el turno no es válido.
-- p_excluir_cita: cita que se está reprogramando (no cuenta como ocupación).
-- ---------------------------------------------------------------------
create or replace function public._validar_turno(
  p_medico_id uuid, p_fecha date, p_hora time, p_excluir_cita uuid default null)
returns void language plpgsql stable security definer set search_path = ''
as $$
declare
  v_inicio       timestamp;
  v_ahora        timestamp := public.ahora_lima();
  v_min_reserva  integer := public.config_valor('anticipacion_min_reserva_min', 120);
  v_horizonte    integer := public.config_valor('horizonte_max_reserva_dias', 30);
begin
  if p_medico_id is null or p_fecha is null or p_hora is null then
    raise exception 'Debes seleccionar médico, fecha y hora.' using errcode = 'P0001';
  end if;

  if extract(minute from p_hora) not in (0,30) or extract(second from p_hora) <> 0 then
    raise exception 'El horario debe iniciar en punto o y media (turnos de 30 minutos).';
  end if;

  if not exists (
    select 1 from public.medicos m join public.especialidades e on e.id = m.especialidad_id
    where m.id = p_medico_id and m.activo and e.activa) then
    raise exception 'El médico seleccionado no está disponible.';
  end if;

  v_inicio := p_fecha + p_hora;

  -- F30: no pasado, anticipación mínima y horizonte máximo
  if v_inicio <= v_ahora then
    raise exception 'No puedes elegir una fecha u hora que ya pasó.';
  end if;
  if v_inicio < v_ahora + pg_catalog.make_interval(mins => v_min_reserva) then
    raise exception 'Las citas deben reservarse con al menos % minutos de anticipación.', v_min_reserva;
  end if;
  if p_fecha > v_ahora::date + v_horizonte then
    raise exception 'Solo puedes reservar hasta % días hacia adelante.', v_horizonte;
  end if;

  -- F16: el turno debe estar dentro de un rango de disponibilidad del médico
  if not exists (
    select 1 from public.disponibilidad d
    where d.medico_id = p_medico_id
      and d.dia_semana = extract(isodow from p_fecha)
      and p_hora >= d.hora_inicio
      and p_hora + interval '30 minutes' <= d.hora_fin
      and p_hora < d.hora_fin) then
    raise exception 'El médico no atiende en ese día u horario.';
  end if;

  -- F16: excepción de agenda (día completo)
  if exists (select 1 from public.excepciones_agenda x
             where x.medico_id = p_medico_id and x.fecha = p_fecha) then
    raise exception 'El médico no atiende el % por una excepción de agenda.', pg_catalog.to_char(p_fecha, 'DD/MM/YYYY');
  end if;

  -- F29: intervalo bloqueado
  if exists (select 1 from public.bloqueos_horario b
             where b.medico_id = p_medico_id and b.fecha = p_fecha and b.activo
               and p_hora < b.hora_fin and p_hora + interval '30 minutes' > b.hora_inicio) then
    raise exception 'Ese horario está bloqueado y no admite reservas.';
  end if;

  -- F08: verificación previa de ocupación (la garantía definitiva es el índice único)
  if exists (select 1 from public.citas c
             where c.medico_id = p_medico_id and c.fecha = p_fecha and c.hora = p_hora
               and c.estado <> 'CANCELADA'
               and (p_excluir_cita is null or c.id <> p_excluir_cita)) then
    raise exception 'Ese horario ya fue reservado. Elige otro horario.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- F06 · Consultar horarios disponibles (turnos libres de un médico en una fecha)
-- ---------------------------------------------------------------------
-- Devuelve dos columnas a propósito: con una sola columna, PostgREST/Supabase
-- puede serializar el resultado como lista de valores en lugar de objetos.
drop function if exists public.horarios_disponibles(uuid, date);
create or replace function public.horarios_disponibles(p_medico_id uuid, p_fecha date)
returns table (hora time, hora_texto text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_ahora       timestamp := public.ahora_lima();
  v_min_reserva integer := public.config_valor('anticipacion_min_reserva_min', 120);
  v_horizonte   integer := public.config_valor('horizonte_max_reserva_dias', 30);
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;
  if p_medico_id is null or p_fecha is null then
    raise exception 'Selecciona un médico y una fecha.';
  end if;
  if p_fecha < v_ahora::date then
    raise exception 'La fecha seleccionada ya pasó.';
  end if;
  if p_fecha > v_ahora::date + v_horizonte then
    raise exception 'Solo puedes consultar hasta % días hacia adelante.', v_horizonte;
  end if;

  return query
  with turnos as (
    select distinct (pg_catalog.generate_series(
              p_fecha + d.hora_inicio,
              p_fecha + d.hora_fin - interval '30 minutes',
              interval '30 minutes'))::time as t
    from public.disponibilidad d
    join public.medicos m on m.id = d.medico_id and m.activo
    join public.especialidades e on e.id = m.especialidad_id and e.activa
    where d.medico_id = p_medico_id
      and d.dia_semana = extract(isodow from p_fecha)
  )
  select tu.t, public._hhmm(tu.t)
  from turnos tu
  where (p_fecha + tu.t) >= v_ahora + pg_catalog.make_interval(mins => v_min_reserva)
    and not exists (select 1 from public.excepciones_agenda x
                    where x.medico_id = p_medico_id and x.fecha = p_fecha)
    and not exists (select 1 from public.bloqueos_horario b
                    where b.medico_id = p_medico_id and b.fecha = p_fecha and b.activo
                      and tu.t < b.hora_fin and tu.t + interval '30 minutes' > b.hora_inicio)
    and not exists (select 1 from public.citas c
                    where c.medico_id = p_medico_id and c.fecha = p_fecha and c.hora = tu.t
                      and c.estado <> 'CANCELADA')
  order by tu.t;
end;
$$;

-- ---------------------------------------------------------------------
-- F07 · Reservar una cita   (+ F08 por índice único, + F30 por _validar_turno)
-- ---------------------------------------------------------------------
create or replace function public.reservar_cita(
  p_medico_id uuid, p_fecha date, p_hora time, p_motivo text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_constraint text;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión para reservar una cita.';
  end if;
  if coalesce(public.rol_actual(), '') <> 'paciente' then
    raise exception 'Solo los pacientes pueden reservar citas.';
  end if;
  if p_motivo is not null and pg_catalog.char_length(p_motivo) > 300 then
    raise exception 'El motivo no puede superar 300 caracteres.';
  end if;

  perform public._validar_turno(p_medico_id, p_fecha, p_hora, null);

  begin
    insert into public.citas (paciente_id, medico_id, fecha, hora, motivo)
    values (auth.uid(), p_medico_id, p_fecha, p_hora, nullif(pg_catalog.btrim(p_motivo), ''))
    returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'citas_paciente_turno_unico_activo' then
      raise exception 'Ya tienes otra cita activa en esa misma fecha y hora.';
    end if;
    raise exception 'Ese horario ya fue reservado. Elige otro horario.';
  end;

  insert into public.historial_citas (cita_id, accion, fecha_nueva, hora_nueva, usuario_id)
  values (v_id, 'CREADA', p_fecha, p_hora, auth.uid());

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Cancelar una cita (soporte; no seleccionada). Aplica la regla F30.
-- ---------------------------------------------------------------------
create or replace function public.cancelar_cita(p_cita_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_cita     public.citas%rowtype;
  v_horas    integer := public.config_valor('anticipacion_min_cambio_horas', 24);
  v_admin    boolean := public.es_admin();
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select * into v_cita from public.citas c where c.id = p_cita_id for update;
  if not found or (not v_admin and v_cita.paciente_id <> auth.uid()) then
    raise exception 'No se encontró la cita.';
  end if;
  if v_cita.estado <> 'CONFIRMADA' then
    raise exception 'Solo se pueden cancelar citas confirmadas.';
  end if;
  if not v_admin and (v_cita.fecha + v_cita.hora) < public.ahora_lima() + pg_catalog.make_interval(hours => v_horas) then
    raise exception 'Solo puedes cancelar con al menos % horas de anticipación.', v_horas;
  end if;

  update public.citas
     set estado = 'CANCELADA', cancelado_en = pg_catalog.now(), actualizado_en = pg_catalog.now()
   where id = p_cita_id;

  insert into public.historial_citas (cita_id, accion, fecha_anterior, hora_anterior, usuario_id)
  values (p_cita_id, 'CANCELADA', v_cita.fecha, v_cita.hora, auth.uid());
end;
$$;

-- ---------------------------------------------------------------------
-- F11 · Reprogramar una cita (mismo médico, nuevo turno disponible)
-- ---------------------------------------------------------------------
create or replace function public.reprogramar_cita(p_cita_id uuid, p_fecha date, p_hora time)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_cita       public.citas%rowtype;
  v_horas      integer := public.config_valor('anticipacion_min_cambio_horas', 24);
  v_max        integer := public.config_valor('max_reprogramaciones', 2);
  v_constraint text;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select * into v_cita from public.citas c where c.id = p_cita_id for update;
  if not found or v_cita.paciente_id <> auth.uid() then
    raise exception 'No se encontró la cita.';
  end if;
  if v_cita.estado <> 'CONFIRMADA' then
    raise exception 'Solo se pueden reprogramar citas confirmadas.';
  end if;
  if (v_cita.fecha + v_cita.hora) < public.ahora_lima() + pg_catalog.make_interval(hours => v_horas) then
    raise exception 'Solo puedes reprogramar con al menos % horas de anticipación.', v_horas;
  end if;
  if v_cita.reprogramaciones >= v_max then
    raise exception 'Esta cita ya alcanzó el máximo de % reprogramaciones.', v_max;
  end if;
  if p_fecha = v_cita.fecha and p_hora = v_cita.hora then
    raise exception 'Elige una fecha u hora distinta a la actual.';
  end if;

  perform public._validar_turno(v_cita.medico_id, p_fecha, p_hora, p_cita_id);

  begin
    update public.citas
       set fecha = p_fecha, hora = p_hora,
           reprogramaciones = reprogramaciones + 1,
           actualizado_en = pg_catalog.now()
     where id = p_cita_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'citas_paciente_turno_unico_activo' then
      raise exception 'Ya tienes otra cita activa en esa misma fecha y hora.';
    end if;
    raise exception 'Ese horario ya fue reservado. Elige otro horario.';
  end;

  insert into public.historial_citas (cita_id, accion, fecha_anterior, hora_anterior, fecha_nueva, hora_nueva, usuario_id)
  values (p_cita_id, 'REPROGRAMADA', v_cita.fecha, v_cita.hora, p_fecha, p_hora, auth.uid());
end;
$$;

-- ---------------------------------------------------------------------
-- F13 · Buscar citas por fecha o estado (también alimenta "Mis citas")
-- Alcance según rol: paciente = propias; médico = asignadas; admin = todas.
-- ---------------------------------------------------------------------
create or replace function public.buscar_citas(
  p_desde date default null, p_hasta date default null, p_estado text default null)
returns table (
  id uuid, fecha date, hora time, estado text, motivo text,
  medico text, especialidad text, paciente text, reprogramaciones smallint)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_rol    text := public.rol_actual();
  v_medico uuid := public.medico_actual_id();
begin
  if auth.uid() is null or v_rol is null then
    raise exception 'Debes iniciar sesión.';
  end if;
  if p_desde is not null and p_hasta is not null and p_desde > p_hasta then
    raise exception 'La fecha "desde" no puede ser posterior a la fecha "hasta".';
  end if;
  if p_estado is not null and p_estado not in ('CONFIRMADA','CANCELADA','ATENDIDA') then
    raise exception 'Estado no válido: %.', p_estado;
  end if;

  return query
  select c.id, c.fecha, c.hora, c.estado, c.motivo,
         m.nombre_completo, e.nombre, p.nombre_completo, c.reprogramaciones
  from public.citas c
  join public.medicos m on m.id = c.medico_id
  join public.especialidades e on e.id = m.especialidad_id
  join public.perfiles p on p.id = c.paciente_id
  where (p_desde is null or c.fecha >= p_desde)
    and (p_hasta is null or c.fecha <= p_hasta)
    and (p_estado is null or c.estado = p_estado)
    and (
      (v_rol = 'paciente' and c.paciente_id = auth.uid()) or
      (v_rol = 'medico'   and c.medico_id = v_medico) or
      (v_rol = 'admin')
    )
  order by c.fecha desc, c.hora desc;
end;
$$;

-- ---------------------------------------------------------------------
-- F12 · Consultar detalle de una cita (incluye historial y acciones permitidas)
-- ---------------------------------------------------------------------
create or replace function public.detalle_cita(p_cita_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_cita    public.citas%rowtype;
  v_rol     text := public.rol_actual();
  v_horas   integer := public.config_valor('anticipacion_min_cambio_horas', 24);
  v_max     integer := public.config_valor('max_reprogramaciones', 2);
  v_a_tiempo boolean;
  v_res     jsonb;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;
  select * into v_cita from public.citas c where c.id = p_cita_id;
  if not found
     or (v_rol = 'paciente' and v_cita.paciente_id <> auth.uid())
     or (v_rol = 'medico' and v_cita.medico_id is distinct from public.medico_actual_id())
     or v_rol is null then
    raise exception 'No se encontró la cita.';
  end if;

  v_a_tiempo := (v_cita.fecha + v_cita.hora) >= public.ahora_lima() + pg_catalog.make_interval(hours => v_horas);

  select jsonb_build_object(
    'id', v_cita.id,
    'fecha', v_cita.fecha,
    'hora', public._hhmm(v_cita.hora),
    'estado', v_cita.estado,
    'motivo', v_cita.motivo,
    'reprogramaciones', v_cita.reprogramaciones,
    'max_reprogramaciones', v_max,
    'creado_en', v_cita.creado_en,
    'medico_id', m.id,
    'medico', m.nombre_completo,
    'especialidad', e.nombre,
    'paciente', p.nombre_completo,
    'puede_cancelar',    v_rol = 'paciente' and v_cita.estado = 'CONFIRMADA' and v_a_tiempo,
    'puede_reprogramar', v_rol = 'paciente' and v_cita.estado = 'CONFIRMADA' and v_a_tiempo and v_cita.reprogramaciones < v_max,
    'historial', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'accion', h.accion,
                 'fecha_anterior', h.fecha_anterior, 'hora_anterior', public._hhmm(h.hora_anterior),
                 'fecha_nueva', h.fecha_nueva, 'hora_nueva', public._hhmm(h.hora_nueva),
                 'creado_en', h.creado_en) order by h.creado_en)
        from public.historial_citas h where h.cita_id = v_cita.id), '[]'::jsonb)
  ) into v_res
  from public.medicos m
  join public.especialidades e on e.id = m.especialidad_id
  join public.perfiles p on p.id = v_cita.paciente_id
  where m.id = v_cita.medico_id;

  return v_res;
end;
$$;

-- ---------------------------------------------------------------------
-- F17 · Consultar agenda diaria del médico
-- Médico: su propia agenda. Admin: debe indicar el médico.
-- ---------------------------------------------------------------------
create or replace function public.agenda_medico(p_fecha date, p_medico_id uuid default null)
returns table (cita_id uuid, hora time, paciente text, estado text, motivo text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_rol    text := public.rol_actual();
  v_medico uuid;
begin
  if v_rol = 'medico' then
    v_medico := public.medico_actual_id();
    if v_medico is null then
      raise exception 'Tu usuario no está vinculado a un médico.';
    end if;
  elsif v_rol = 'admin' then
    v_medico := p_medico_id;
    if v_medico is null then
      raise exception 'Selecciona un médico.';
    end if;
  else
    raise exception 'No autorizado: la agenda solo está disponible para médicos y administradores.';
  end if;
  if p_fecha is null then
    raise exception 'Selecciona una fecha.';
  end if;

  return query
  select c.id, c.hora, p.nombre_completo, c.estado, c.motivo
  from public.citas c
  join public.perfiles p on p.id = c.paciente_id
  where c.medico_id = v_medico and c.fecha = p_fecha
    and c.estado <> 'CANCELADA'   -- las canceladas ya no ocupan la agenda
  order by c.hora;
end;
$$;

-- ---------------------------------------------------------------------
-- F16 · Configurar disponibilidad del médico
-- ---------------------------------------------------------------------
create or replace function public.agregar_disponibilidad(
  p_medico_id uuid, p_dia_semana smallint, p_hora_inicio time, p_hora_fin time)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_choque record;
begin
  if not public._puede_gestionar_agenda(p_medico_id) then
    raise exception 'No autorizado para modificar la agenda de este médico.';
  end if;
  if p_dia_semana is null or p_dia_semana not between 1 and 7 then
    raise exception 'Selecciona un día de la semana válido.';
  end if;
  if p_hora_inicio is null or p_hora_fin is null then
    raise exception 'Indica hora de inicio y hora de fin.';
  end if;
  if p_hora_fin <= p_hora_inicio then
    raise exception 'La hora de fin debe ser posterior a la hora de inicio.';
  end if;
  if extract(minute from p_hora_inicio) not in (0,30) or extract(minute from p_hora_fin) not in (0,30) then
    raise exception 'Las horas deben ser en punto o y media.';
  end if;

  select d.hora_inicio, d.hora_fin into v_choque
  from public.disponibilidad d
  where d.medico_id = p_medico_id and d.dia_semana = p_dia_semana
    and p_hora_inicio < d.hora_fin and p_hora_fin > d.hora_inicio
  limit 1;
  if found then
    raise exception 'El rango se superpone con otro ya registrado (% – %).',
      public._hhmm(v_choque.hora_inicio), public._hhmm(v_choque.hora_fin);
  end if;

  insert into public.disponibilidad (medico_id, dia_semana, hora_inicio, hora_fin)
  values (p_medico_id, p_dia_semana, p_hora_inicio, p_hora_fin)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.eliminar_disponibilidad(p_disponibilidad_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_d public.disponibilidad%rowtype;
  v_n integer;
begin
  select * into v_d from public.disponibilidad d where d.id = p_disponibilidad_id;
  if not found or not public._puede_gestionar_agenda(v_d.medico_id) then
    raise exception 'No se encontró el rango de disponibilidad.';
  end if;

  select count(*) into v_n from public.citas c
  where c.medico_id = v_d.medico_id and c.estado = 'CONFIRMADA'
    and (c.fecha + c.hora) > public.ahora_lima()
    and extract(isodow from c.fecha) = v_d.dia_semana
    and c.hora >= v_d.hora_inicio and c.hora < v_d.hora_fin;
  if v_n > 0 then
    raise exception 'No se puede eliminar: hay % cita(s) confirmada(s) futuras en ese rango.', v_n;
  end if;

  delete from public.disponibilidad where id = p_disponibilidad_id;
end;
$$;

create or replace function public.agregar_excepcion(p_medico_id uuid, p_fecha date, p_motivo text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_n  integer;
begin
  if not public._puede_gestionar_agenda(p_medico_id) then
    raise exception 'No autorizado para modificar la agenda de este médico.';
  end if;
  if p_fecha is null or p_fecha < public.ahora_lima()::date then
    raise exception 'La fecha de la excepción debe ser hoy o una fecha futura.';
  end if;
  if p_motivo is null or pg_catalog.char_length(pg_catalog.btrim(p_motivo)) < 3 then
    raise exception 'Indica un motivo (mínimo 3 caracteres).';
  end if;

  select count(*) into v_n from public.citas c
  where c.medico_id = p_medico_id and c.fecha = p_fecha and c.estado = 'CONFIRMADA';
  if v_n > 0 then
    raise exception 'No se puede registrar la excepción: hay % cita(s) confirmada(s) ese día.', v_n;
  end if;

  begin
    insert into public.excepciones_agenda (medico_id, fecha, motivo, creado_por)
    values (p_medico_id, p_fecha, pg_catalog.btrim(p_motivo), auth.uid())
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Ya existe una excepción para ese médico en esa fecha.';
  end;
  return v_id;
end;
$$;

create or replace function public.eliminar_excepcion(p_excepcion_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_medico uuid;
begin
  select x.medico_id into v_medico from public.excepciones_agenda x where x.id = p_excepcion_id;
  if not found or not public._puede_gestionar_agenda(v_medico) then
    raise exception 'No se encontró la excepción.';
  end if;
  delete from public.excepciones_agenda where id = p_excepcion_id;
end;
$$;

-- ---------------------------------------------------------------------
-- F29 · Bloquear horario no disponible
-- ---------------------------------------------------------------------
create or replace function public.bloquear_horario(
  p_medico_id uuid, p_fecha date, p_hora_inicio time, p_hora_fin time, p_motivo text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_n  integer;
begin
  if not public._puede_gestionar_agenda(p_medico_id) then
    raise exception 'No autorizado para bloquear horarios de este médico.';
  end if;
  if p_fecha is null or p_hora_inicio is null or p_hora_fin is null then
    raise exception 'Indica fecha, hora de inicio y hora de fin.';
  end if;
  if p_hora_fin <= p_hora_inicio then
    raise exception 'La hora de fin debe ser posterior a la hora de inicio.';
  end if;
  if extract(minute from p_hora_inicio) not in (0,30) or extract(minute from p_hora_fin) not in (0,30) then
    raise exception 'Las horas deben ser en punto o y media.';
  end if;
  if (p_fecha + p_hora_inicio) <= public.ahora_lima() then
    raise exception 'No se puede bloquear un intervalo que ya comenzó o pasó.';
  end if;
  if p_motivo is null or pg_catalog.char_length(pg_catalog.btrim(p_motivo)) < 3 then
    raise exception 'Indica un motivo (mínimo 3 caracteres).';
  end if;

  if exists (select 1 from public.bloqueos_horario b
             where b.medico_id = p_medico_id and b.fecha = p_fecha and b.activo
               and p_hora_inicio < b.hora_fin and p_hora_fin > b.hora_inicio) then
    raise exception 'El intervalo se superpone con otro bloqueo activo.';
  end if;

  select count(*) into v_n from public.citas c
  where c.medico_id = p_medico_id and c.fecha = p_fecha and c.estado = 'CONFIRMADA'
    and c.hora >= p_hora_inicio and c.hora < p_hora_fin;
  if v_n > 0 then
    raise exception 'No se puede bloquear: hay % cita(s) confirmada(s) en ese intervalo.', v_n;
  end if;

  insert into public.bloqueos_horario (medico_id, fecha, hora_inicio, hora_fin, motivo, creado_por)
  values (p_medico_id, p_fecha, p_hora_inicio, p_hora_fin, pg_catalog.btrim(p_motivo), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.desbloquear_horario(p_bloqueo_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_medico uuid;
begin
  select b.medico_id into v_medico from public.bloqueos_horario b where b.id = p_bloqueo_id and b.activo;
  if not found or not public._puede_gestionar_agenda(v_medico) then
    raise exception 'No se encontró el bloqueo activo.';
  end if;
  update public.bloqueos_horario set activo = false where id = p_bloqueo_id;
end;
$$;

-- ---------------------------------------------------------------------
-- F30 · Actualizar parámetros de anticipación y cancelación (solo admin)
-- ---------------------------------------------------------------------
create or replace function public.actualizar_configuracion(p_clave text, p_valor integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_min integer; v_max integer;
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede modificar la configuración.';
  end if;
  case p_clave
    when 'anticipacion_min_reserva_min'  then v_min := 0; v_max := 1440;
    when 'horizonte_max_reserva_dias'    then v_min := 1; v_max := 180;
    when 'anticipacion_min_cambio_horas' then v_min := 0; v_max := 168;
    when 'max_reprogramaciones'          then v_min := 0; v_max := 5;
    else raise exception 'Parámetro desconocido: %.', p_clave;
  end case;
  if p_valor is null or p_valor < v_min or p_valor > v_max then
    raise exception 'El valor de % debe estar entre % y %.', p_clave, v_min, v_max;
  end if;
  update public.configuracion set valor = p_valor, actualizado_en = pg_catalog.now() where clave = p_clave;
end;
$$;
