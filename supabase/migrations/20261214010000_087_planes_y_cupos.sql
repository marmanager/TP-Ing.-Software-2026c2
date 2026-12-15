-- 087_planes_y_cupos.sql — precios y cupos de Básico y Pro.
-- Correr después de la 086. La API y el front ya leen los planes desde estas
-- tablas; no se agregan cargos adicionales.

-- Los precios anuales equivalen a diez mensualidades (dos meses bonificados).
update suscripcion_precio p
   set precio = case
     when s.nombre = 'Básico' and p.periodo = 'mensual' then 50
     when s.nombre = 'Básico' and p.periodo = 'anual' then 500
     when s.nombre = 'Pro' and p.periodo = 'mensual' then 100
     when s.nombre = 'Pro' and p.periodo = 'anual' then 1000
   end
  from suscripcion s
 where p.suscripcion_id = s.id
   and p.moneda = 'USD'
   and (s.nombre, p.periodo) in (
     ('Básico', 'mensual'), ('Básico', 'anual'),
     ('Pro', 'mensual'), ('Pro', 'anual')
   );

update suscripcion
   set descripcion = case nombre
     when 'Básico' then 'Hasta 3 empleados y 1 negocio.'
     when 'Pro' then 'Hasta 10 empleados y 3 negocios. Soporte técnico con prioridad y acceso anticipado a nuevas funcionalidades.'
     else descripcion
   end
 where nombre in ('Básico', 'Pro');

-- El plan se aplica a la cuenta que creó el negocio. Durante la prueba o sin
-- suscripción paga se usan los cupos de Básico. Un Pro contratado en cualquiera
-- de los negocios propios eleva los cupos para todos los negocios de esa cuenta.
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
         ) then 10 else 3 end,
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
    raise exception 'Este plan permite hasta % empleados. Cambiá a Pro para sumar más.', maximo
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists empleado_controlar_cupo on empleado;
create trigger empleado_controlar_cupo
before insert on empleado
for each row execute function controlar_cupo_empleados();

create or replace function controlar_cupo_negocios()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  maximo integer;
  actuales integer;
begin
  if new.creado_por is null then return new; end if;

  -- Serializa altas simultáneas de negocios de la misma cuenta.
  perform pg_advisory_xact_lock(hashtextextended(new.creado_por::text, 0));
  select c.negocios into maximo from cupos_de_cuenta(new.creado_por) c;
  select count(*) into actuales from negocio where creado_por = new.creado_por;

  if actuales >= maximo then
    raise exception 'Este plan permite hasta % negocio. Cambiá a Pro para crear más.', maximo
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists negocio_controlar_cupo on negocio;
create trigger negocio_controlar_cupo
before insert on negocio
for each row execute function controlar_cupo_negocios();

revoke all on function cupos_de_cuenta(uuid) from public, anon, authenticated;
revoke all on function controlar_cupo_empleados() from public, anon, authenticated;
revoke all on function controlar_cupo_negocios() from public, anon, authenticated;
