-- =====================================================================
-- CLÍNICA VIDA · 03_seguridad.sql
-- Row Level Security (RLS) y permisos.
-- Principio: los clientes solo LEEN lo que les corresponde; toda escritura
-- se hace mediante funciones RPC que aplican las reglas de negocio.
-- =====================================================================

alter table public.perfiles           enable row level security;
alter table public.especialidades     enable row level security;
alter table public.medicos            enable row level security;
alter table public.disponibilidad     enable row level security;
alter table public.excepciones_agenda enable row level security;
alter table public.bloqueos_horario   enable row level security;
alter table public.citas              enable row level security;
alter table public.historial_citas    enable row level security;
alter table public.configuracion      enable row level security;

-- Perfiles: cada usuario ve el suyo; el admin ve todos.
drop policy if exists perfiles_leer on public.perfiles;
create policy perfiles_leer on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or public.es_admin());

-- Catálogos: lectura para usuarios autenticados.
drop policy if exists especialidades_leer on public.especialidades;
create policy especialidades_leer on public.especialidades for select to authenticated using (true);

drop policy if exists medicos_leer on public.medicos;
create policy medicos_leer on public.medicos for select to authenticated using (true);

drop policy if exists disponibilidad_leer on public.disponibilidad;
create policy disponibilidad_leer on public.disponibilidad for select to authenticated using (true);

drop policy if exists configuracion_leer on public.configuracion;
create policy configuracion_leer on public.configuracion for select to authenticated using (true);

-- Excepciones y bloqueos: solo admin o el médico dueño de la agenda.
drop policy if exists excepciones_leer on public.excepciones_agenda;
create policy excepciones_leer on public.excepciones_agenda for select to authenticated
  using (public.es_admin() or medico_id = public.medico_actual_id());

drop policy if exists bloqueos_leer on public.bloqueos_horario;
create policy bloqueos_leer on public.bloqueos_horario for select to authenticated
  using (public.es_admin() or medico_id = public.medico_actual_id());

-- Citas: paciente ve las suyas; médico las asignadas; admin todas.
drop policy if exists citas_leer on public.citas;
create policy citas_leer on public.citas for select to authenticated
  using (paciente_id = (select auth.uid())
         or medico_id = public.medico_actual_id()
         or public.es_admin());

-- Historial: solo vía detalle_cita(); lectura directa solo admin.
drop policy if exists historial_leer on public.historial_citas;
create policy historial_leer on public.historial_citas for select to authenticated
  using (public.es_admin());

-- ---------------------------------------------------------------------
-- Permisos de tabla: nada para anon; solo SELECT para authenticated.
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
grant select on public.perfiles, public.especialidades, public.medicos, public.disponibilidad,
                public.excepciones_agenda, public.bloqueos_horario, public.citas,
                public.historial_citas, public.configuracion
  to authenticated;

-- ---------------------------------------------------------------------
-- Permisos de funciones: por defecto Postgres permite EXECUTE a PUBLIC.
-- Se revoca todo y se concede solo lo que la interfaz necesita.
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.es_admin()                                      to authenticated;
grant execute on function public.rol_actual()                                    to authenticated;
grant execute on function public.medico_actual_id()                              to authenticated;
grant execute on function public.ahora_lima()                                    to authenticated;
grant execute on function public.horarios_disponibles(uuid, date)                to authenticated;
grant execute on function public.reservar_cita(uuid, date, time, text)           to authenticated;
grant execute on function public.cancelar_cita(uuid)                             to authenticated;
grant execute on function public.reprogramar_cita(uuid, date, time)              to authenticated;
grant execute on function public.buscar_citas(date, date, text)                  to authenticated;
grant execute on function public.detalle_cita(uuid)                              to authenticated;
grant execute on function public.agenda_medico(date, uuid)                       to authenticated;
grant execute on function public.agregar_disponibilidad(uuid, smallint, time, time) to authenticated;
grant execute on function public.eliminar_disponibilidad(uuid)                   to authenticated;
grant execute on function public.agregar_excepcion(uuid, date, text)             to authenticated;
grant execute on function public.eliminar_excepcion(uuid)                        to authenticated;
grant execute on function public.bloquear_horario(uuid, date, time, time, text)  to authenticated;
grant execute on function public.desbloquear_horario(uuid)                       to authenticated;
grant execute on function public.actualizar_configuracion(text, integer)         to authenticated;
-- Funciones internas (_validar_turno, _puede_gestionar_agenda, config_valor, etc.)
-- quedan sin EXECUTE para los clientes; solo las usan las funciones anteriores.
