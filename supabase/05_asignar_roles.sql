-- =====================================================================
-- CLÍNICA VIDA · 05_asignar_roles.sql
-- Ejecutar DESPUÉS de registrar las cuentas de prueba desde la web.
-- No existe formulario para elegir rol: es intencional (seguridad).
-- Reemplaza los correos por los de las cuentas ficticias del equipo.
-- =====================================================================

-- 1) Administrador
update public.perfiles set rol = 'admin'
where id = (select id from auth.users where email = 'admin.clinicavida@ejemplo.com');

-- 2) Médico: vincular la cuenta a un médico existente
update public.perfiles set rol = 'medico'
where id = (select id from auth.users where email = 'medico.ana@ejemplo.com');

update public.medicos set perfil_id = (select id from auth.users where email = 'medico.ana@ejemplo.com')
where nombre_completo = 'Dra. Ana Pérez Salas';

-- Verificación
select u.email, p.nombre_completo, p.rol, m.nombre_completo as medico_vinculado
from auth.users u
join public.perfiles p on p.id = u.id
left join public.medicos m on m.perfil_id = p.id
order by p.rol, u.email;
