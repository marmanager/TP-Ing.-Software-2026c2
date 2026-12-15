-- 088_cuentas_de_empleados.sql — el dueño no consume un cupo de empleado.
-- Correr después de la 087.

update suscripcion
   set descripcion = case nombre
     when 'Básico' then 'Acceso al sistema para un negocio.'
     when 'Pro' then 'Soporte técnico con prioridad y acceso anticipado a nuevas funcionalidades.'
     else descripcion
   end
 where nombre in ('Básico', 'Pro');

-- Las filas de empleado incluyen al administrador/dueño. Se suma esa fila al
-- límite efectivo para que el plan ofrezca 3 o 10 cuentas adicionales.
create or replace function cupos_de_cuenta(p_creador uuid)
returns table (empleados integer, negocios integer)
language sql
stable
security definer
set search_path = public
as $$
  select case when exists (
           select 1
             from negocio n
             join usuario_suscripcion us on us.negocio_id = n.id
             join suscripcion s on s.id = us.suscripcion_id
            where n.creado_por = p_creador
              and us.estado = 'authorized'
              and s.nombre = 'Pro'
         ) then 11 else 4 end,
         case when exists (
           select 1
             from negocio n
             join usuario_suscripcion us on us.negocio_id = n.id
             join suscripcion s on s.id = us.suscripcion_id
            where n.creado_por = p_creador
              and us.estado = 'authorized'
              and s.nombre = 'Pro'
         ) then 3 else 1 end;
$$;

create or replace function controlar_cupo_empleados()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  creador uuid;
  maximo integer;
  actuales integer;
begin
  select creado_por into creador from negocio where id = new.negocio_id;
  select c.empleados into maximo from cupos_de_cuenta(creador) c;
  perform 1 from negocio where id = new.negocio_id for update;
  select count(*) into actuales from empleado where negocio_id = new.negocio_id;

  if actuales >= maximo then
    raise exception 'Este plan incluye 1 cuenta administradora y hasta % cuentas adicionales de empleados por negocio.', maximo - 1
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
