-- =====================================================================
-- CLÍNICA VIDA · 01_esquema.sql
-- Tablas, restricciones e índices.
-- Ejecutar en Supabase > SQL Editor en este orden: 01, 02, 03, 04.
-- (o ejecutar instalar_todo.sql, que contiene los cuatro en orden)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Perfiles de usuario (1 a 1 con auth.users). Rol asignado solo por SQL.
-- ---------------------------------------------------------------------
create table if not exists public.perfiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  nombre_completo text not null check (char_length(trim(nombre_completo)) between 3 and 120),
  rol             text not null default 'paciente' check (rol in ('paciente','medico','admin')),
  creado_en       timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Especialidades
-- ---------------------------------------------------------------------
create table if not exists public.especialidades (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null unique,
  descripcion text,
  activa      boolean not null default true,
  creado_en   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Médicos. perfil_id enlaza al usuario con rol 'medico' (opcional).
-- ---------------------------------------------------------------------
create table if not exists public.medicos (
  id               uuid primary key default gen_random_uuid(),
  nombre_completo  text not null,
  especialidad_id  uuid not null references public.especialidades(id),
  perfil_id        uuid unique references public.perfiles(id) on delete set null,
  activo           boolean not null default true,
  creado_en        timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- F16 · Disponibilidad semanal del médico (rangos por día de la semana)
-- dia_semana: 1 = lunes ... 7 = domingo (ISO)
-- ---------------------------------------------------------------------
create table if not exists public.disponibilidad (
  id          uuid primary key default gen_random_uuid(),
  medico_id   uuid not null references public.medicos(id) on delete cascade,
  dia_semana  smallint not null check (dia_semana between 1 and 7),
  hora_inicio time not null,
  hora_fin    time not null,
  creado_en   timestamptz not null default now(),
  constraint disp_rango_valido check (hora_fin > hora_inicio),
  constraint disp_media_hora check (
    extract(minute from hora_inicio) in (0,30) and extract(second from hora_inicio) = 0 and
    extract(minute from hora_fin)    in (0,30) and extract(second from hora_fin)    = 0)
);
create index if not exists disponibilidad_medico_dia_idx on public.disponibilidad(medico_id, dia_semana);

-- ---------------------------------------------------------------------
-- F16 · Excepciones de agenda: días completos en que el médico NO atiende
-- (vacaciones, feriado, capacitación).
-- ---------------------------------------------------------------------
create table if not exists public.excepciones_agenda (
  id         uuid primary key default gen_random_uuid(),
  medico_id  uuid not null references public.medicos(id) on delete cascade,
  fecha      date not null,
  motivo     text not null check (char_length(trim(motivo)) between 3 and 200),
  creado_por uuid references public.perfiles(id),
  creado_en  timestamptz not null default now(),
  constraint excepcion_unica unique (medico_id, fecha)
);

-- ---------------------------------------------------------------------
-- F29 · Bloqueos de un intervalo horario puntual en una fecha.
-- ---------------------------------------------------------------------
create table if not exists public.bloqueos_horario (
  id          uuid primary key default gen_random_uuid(),
  medico_id   uuid not null references public.medicos(id) on delete cascade,
  fecha       date not null,
  hora_inicio time not null,
  hora_fin    time not null,
  motivo      text not null check (char_length(trim(motivo)) between 3 and 200),
  activo      boolean not null default true,
  creado_por  uuid references public.perfiles(id),
  creado_en   timestamptz not null default now(),
  constraint bloqueo_rango_valido check (hora_fin > hora_inicio),
  constraint bloqueo_media_hora check (
    extract(minute from hora_inicio) in (0,30) and extract(minute from hora_fin) in (0,30))
);
create index if not exists bloqueos_medico_fecha_idx on public.bloqueos_horario(medico_id, fecha) where activo;

-- ---------------------------------------------------------------------
-- Citas
-- Nota de diseño: NO se usa un CHECK (fecha >= current_date) porque
-- Postgres lo reevalúa en cada UPDATE e impediría actualizar citas
-- pasadas (defecto encontrado en el sistema base). La regla de fecha
-- futura se valida en las funciones reservar_cita / reprogramar_cita.
-- ---------------------------------------------------------------------
create table if not exists public.citas (
  id                uuid primary key default gen_random_uuid(),
  paciente_id       uuid not null references public.perfiles(id),
  medico_id         uuid not null references public.medicos(id),
  fecha             date not null,
  hora              time not null,
  motivo            text check (motivo is null or char_length(motivo) <= 300),
  estado            text not null default 'CONFIRMADA' check (estado in ('CONFIRMADA','CANCELADA','ATENDIDA')),
  reprogramaciones  smallint not null default 0 check (reprogramaciones >= 0),
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  cancelado_en      timestamptz,
  constraint cita_media_hora check (extract(minute from hora) in (0,30) and extract(second from hora) = 0)
);

-- F08 · Prevenir doble reserva: un solo turno activo por médico/fecha/hora.
-- Es la garantía real (también ante dos reservas simultáneas).
create unique index if not exists citas_turno_unico_activo
  on public.citas(medico_id, fecha, hora)
  where estado <> 'CANCELADA';

-- Un paciente no puede tener dos citas activas a la misma fecha y hora.
create unique index if not exists citas_paciente_turno_unico_activo
  on public.citas(paciente_id, fecha, hora)
  where estado <> 'CANCELADA';

create index if not exists citas_paciente_fecha_idx on public.citas(paciente_id, fecha);
create index if not exists citas_medico_fecha_idx   on public.citas(medico_id, fecha);

-- ---------------------------------------------------------------------
-- Historial de cambios de cada cita (trazabilidad; se muestra en F12)
-- ---------------------------------------------------------------------
create table if not exists public.historial_citas (
  id              uuid primary key default gen_random_uuid(),
  cita_id         uuid not null references public.citas(id) on delete cascade,
  accion          text not null check (accion in ('CREADA','CANCELADA','REPROGRAMADA','ATENDIDA')),
  fecha_anterior  date,
  hora_anterior   time,
  fecha_nueva     date,
  hora_nueva      time,
  usuario_id      uuid references public.perfiles(id),
  creado_en       timestamptz not null default now()
);
create index if not exists historial_cita_idx on public.historial_citas(cita_id, creado_en);

-- ---------------------------------------------------------------------
-- F30 · Parámetros configurables de anticipación y cancelación
-- ---------------------------------------------------------------------
create table if not exists public.configuracion (
  clave       text primary key,
  valor       integer not null check (valor >= 0),
  descripcion text not null,
  actualizado_en timestamptz not null default now()
);
