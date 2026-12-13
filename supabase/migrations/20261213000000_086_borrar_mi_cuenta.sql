-- ============================================================
-- 086_borrar_mi_cuenta.sql — que cada uno pueda borrar su propia cuenta
-- (auditoría de sesión: Mi perfil no tenía cómo)
--
-- Correr entero en el SQL Editor de Supabase, después de la 085. Es
-- idempotente. Va ANTES de desplegar la API que la usa (DELETE /cuenta).
--
-- Es una función de la base y no la clave de servicio en la API: esa clave
-- no atiende al navegador (compartido/supabase.ts). Borra sólo la cuenta de
-- quien llama (auth.uid()), nunca otra.
--
-- QUÉ SE BORRA Y QUÉ QUEDA. Se borra la fila de auth.users; lo demás lo
-- resuelven las claves que ya están:
--   usuario                       se borra (cascade desde auth.users).
--   empleado.usuario_id           queda en null: la ficha sigue en Equipo
--       con su nombre, sin cuenta que entre con ella.
--   evento.autor                  es texto: el historial sigue diciendo
--       quién hizo cada cosa.
--   negocio.creado_por, invitaciones   quedan en null.
--   solicitud_de_ingreso, prueba_gratis, google_calendar   se borran.
--   usuario_suscripcion           se borra (cascade). Por eso no se deja
--       borrar con una suscripción pagando: Mercado Pago seguiría cobrando
--       y acá no quedaría el registro.
--
-- CUÁNDO NO SE PUEDE (el mensaje es el código que lee la API):
--   mail_no_coincide       el mail que escribió para confirmar no es el suyo.
--   cuenta_con_equipo      creó un negocio en el que hay otras cuentas: el
--       negocio se quedaría sin dueño. Primero tiene que sacarlas.
--   suscripcion_activa     un negocio que creó tiene la suscripción pagando.
--
-- Un negocio que creó y en el que está solo queda como está, sin nadie
-- adentro: los datos no se borran por borrar una cuenta.
-- ============================================================

create or replace function borrar_mi_cuenta(p_email text) returns void
  language plpgsql security definer set search_path to 'public' as $$
declare
  v_yo uuid := auth.uid();
  v_mail text;
begin
  if v_yo is null then
    raise exception 'sin_sesion';
  end if;

  select email into v_mail from auth.users where id = v_yo;
  if v_mail is null or lower(trim(coalesce(p_email, ''))) <> lower(v_mail) then
    raise exception 'mail_no_coincide';
  end if;

  if exists (
    select 1
      from negocio n
      join empleado e on e.negocio_id = n.id
     where n.creado_por = v_yo
       and e.usuario_id is not null
       and e.usuario_id <> v_yo
  ) then
    raise exception 'cuenta_con_equipo';
  end if;

  if exists (
    select 1
      from negocio n
      join usuario_suscripcion s on s.negocio_id = n.id
     where n.creado_por = v_yo
       and s.estado = 'authorized'
  ) then
    raise exception 'suscripcion_activa';
  end if;

  delete from auth.users where id = v_yo;
end;
$$;

revoke all on function borrar_mi_cuenta(text) from public, anon;
grant execute on function borrar_mi_cuenta(text) to authenticated;
