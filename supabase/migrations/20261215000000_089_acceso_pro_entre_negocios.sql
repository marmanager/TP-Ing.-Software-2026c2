-- Un Pro autorizado cubre los negocios creados por la misma cuenta.
-- Correr después de la 088.
create or replace function negocio_cubierto_por_pro()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from negocio n
      cross join lateral cupos_de_cuenta(n.creado_por) c
     where n.id = mi_negocio()
       and c.negocios = 3
       and exists (
         select 1 from empleado e
          where e.negocio_id = n.id and e.usuario_id = auth.uid()
       )
  );
$$;

revoke all on function negocio_cubierto_por_pro() from public, anon;
grant execute on function negocio_cubierto_por_pro() to authenticated;
