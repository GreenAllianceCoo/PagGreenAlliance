-- ============================================================
-- 2026-12-02 — Códigos de referido con bono (pedido de Sebas).
-- APLICADA en producción el 2026-12-02 (Sebas, desde el SQL Editor).
-- Va después de 20261201000000_dominio_correo_institucional_fijo. Idempotente.
--
-- Reglas (decididas por Sebas el 2026-12-02):
--  * Cada asociado activo tiene un código de referido. Al principio es
--    aleatorio (6 caracteres, sin O/0/I/1) y lo puede personalizar UNA vez
--    (4 a 12 letras o números, único sin distinguir mayúsculas, sin palabras
--    ofensivas). Al personalizarlo, el código anterior deja de funcionar.
--    Asesores, admins, secretarios y convenios no tienen código.
--  * En /afiliacion el código es opcional. Se guarda en la solicitud
--    (referido_por) y al aprobarla pasa a perfiles.referido_por.
--    Nadie se refiere a sí mismo (se compara la cédula).
--  * Un referido CUENTA cuando su proceso ejecutivo llega a «operando»
--    (o después), sigue activo, no está eliminado y no tiene un retiro
--    anticipado atendido (misma idea que los premios de asesores).
--  * Al llegar a la meta (5) se crea UNA sola vez el bono (500.000) en
--    estado «por_revisar». La cooperativa revisa los referidos, acuerda la
--    forma de pago con el asociado («verificado», con la forma de pago) y lo
--    marca «pagado». También lo puede anular con motivo (y reabrir).
--  * Meta, monto y encendido/apagado se cambian en configuracion_referidos
--    (solo admin). Apagado = el registro no acepta códigos y el asociado no
--    ve el cuadro; los bonos ya ganados y los referidos ya registrados siguen.
--
-- La lista de palabras bloqueadas debe coincidir con
-- lib/referidos/codigo.ts (PALABRAS_BLOQUEADAS y RESERVADOS); hay una prueba
-- que lo revisa (tests/unit/referidos.test.ts).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Configuración del programa (una sola fila)
-- ------------------------------------------------------------
create table if not exists public.configuracion_referidos (
  id              boolean primary key default true check (id),
  activo          boolean not null default true,
  meta            integer not null default 5 check (meta between 1 and 50),
  monto           integer not null default 500000 check (monto between 0 and 50000000),
  actualizado_por uuid references public.perfiles (id) on delete set null,
  actualizado_at  timestamptz not null default now()
);
comment on table public.configuracion_referidos is
  'Una sola fila: programa de referidos encendido o apagado, meta de referidos válidos y monto del bono. Solo se cambia con admin_configurar_referidos().';
insert into public.configuracion_referidos (id) values (true) on conflict (id) do nothing;

alter table public.configuracion_referidos enable row level security;
revoke all on public.configuracion_referidos from public, anon, authenticated;
-- Sin políticas: se lee con estado_programa_referidos() y se cambia con la RPC del admin.

-- ------------------------------------------------------------
-- 2. Códigos
-- ------------------------------------------------------------
create table if not exists public.codigos_referido (
  asociado_id      uuid primary key references public.perfiles (id) on delete cascade,
  codigo           text not null unique check (codigo ~ '^[A-Z0-9]{4,12}$'),
  codigo_anterior  text check (codigo_anterior is null or codigo_anterior ~ '^[A-Z0-9]{4,12}$'),
  personalizado_at timestamptz,
  created_at       timestamptz not null default now(),
  constraint codigos_referido_personalizado_chk check ((personalizado_at is null) = (codigo_anterior is null))
);
comment on table public.codigos_referido is
  'Código de referido de cada asociado (en MAYÚSCULAS). Se crea con mi_codigo_referido() y se personaliza una vez con personalizar_codigo_referido(); codigo_anterior es el aleatorio que dejó de funcionar.';

alter table public.codigos_referido enable row level security;
revoke all on public.codigos_referido from public, anon, authenticated;
-- Sin políticas a propósito: todo pasa por funciones SECURITY DEFINER.

-- ------------------------------------------------------------
-- 3. Quién refirió a quién
-- ------------------------------------------------------------
alter table public.solicitudes_afiliacion
  add column if not exists referido_por uuid references public.perfiles (id) on delete set null,
  add column if not exists codigo_referido text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'solicitudes_afiliacion_codigo_referido_chk') then
    alter table public.solicitudes_afiliacion
      add constraint solicitudes_afiliacion_codigo_referido_chk
      check (codigo_referido is null or codigo_referido ~ '^[A-Z0-9]{4,12}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'solicitudes_afiliacion_referido_coherente_chk') then
    alter table public.solicitudes_afiliacion
      add constraint solicitudes_afiliacion_referido_coherente_chk
      check (referido_por is null or codigo_referido is not null);
  end if;
end $$;
comment on column public.solicitudes_afiliacion.referido_por is
  'Asociado dueño del código de referido que escribió el solicitante (opcional). Al aprobar pasa a perfiles.referido_por.';
comment on column public.solicitudes_afiliacion.codigo_referido is
  'Código tal como estaba cuando se registró (en mayúsculas), para la ficha del admin.';
create index if not exists ix_solicitudes_afiliacion_referido on public.solicitudes_afiliacion (referido_por)
  where referido_por is not null;

alter table public.perfiles
  add column if not exists referido_por uuid references public.perfiles (id) on delete set null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'perfiles_referido_no_propio_chk') then
    alter table public.perfiles
      add constraint perfiles_referido_no_propio_chk check (referido_por is null or referido_por <> id);
  end if;
end $$;
comment on column public.perfiles.referido_por is
  'Asociado que lo refirió (copiado de la solicitud de afiliación aprobada). No se cambia desde la API.';
create index if not exists ix_perfiles_referido_por on public.perfiles (referido_por) where referido_por is not null;

-- Nadie cambia referido_por con un update directo (el service role sí, al aprobar).
create or replace function public.proteger_referido_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and new.referido_por is distinct from old.referido_por then
    raise exception 'El referido de un asociado no se cambia desde aquí';
  end if;
  return new;
end;
$$;
revoke all on function public.proteger_referido_perfil() from public, anon, authenticated;
drop trigger if exists tr_proteger_referido_perfil on public.perfiles;
create trigger tr_proteger_referido_perfil
  before update of referido_por on public.perfiles
  for each row execute function public.proteger_referido_perfil();

-- En la solicitud solo lo cambia admin_cambiar_referido_solicitud().
create or replace function public.proteger_referido_solicitud()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and (new.referido_por is distinct from old.referido_por or new.codigo_referido is distinct from old.codigo_referido)
     and not (coalesce(current_setting('ga.cambiar_referido', true), '') = 'si' and public.es_admin()) then
    raise exception 'El código de referido de la solicitud solo se cambia con la opción del administrador';
  end if;
  return new;
end;
$$;
revoke all on function public.proteger_referido_solicitud() from public, anon, authenticated;
drop trigger if exists tr_proteger_referido_solicitud on public.solicitudes_afiliacion;
create trigger tr_proteger_referido_solicitud
  before update of referido_por, codigo_referido on public.solicitudes_afiliacion
  for each row execute function public.proteger_referido_solicitud();

-- ------------------------------------------------------------
-- 4. Bonos
-- ------------------------------------------------------------
create table if not exists public.bonos_referido (
  asociado_id        uuid primary key references public.perfiles (id) on delete cascade,
  meta               integer not null check (meta between 1 and 50),
  monto              integer not null check (monto >= 0),
  referidos_al_ganar integer not null check (referidos_al_ganar >= meta),
  estado             text not null default 'por_revisar'
                     check (estado in ('por_revisar', 'verificado', 'pagado', 'anulado')),
  forma_pago         text check (forma_pago is null or char_length(forma_pago) between 3 and 300),
  nota               text check (nota is null or char_length(nota) between 3 and 500),
  alcanzado_at       timestamptz not null default now(),
  verificado_at      timestamptz,
  pagado_at          timestamptz,
  actualizado_por    uuid references public.perfiles (id) on delete set null,
  actualizado_at     timestamptz not null default now(),
  constraint bonos_referido_verificado_chk check (estado not in ('verificado', 'pagado') or forma_pago is not null),
  constraint bonos_referido_pagado_chk check ((estado = 'pagado') = (pagado_at is not null))
);
comment on table public.bonos_referido is
  'Un bono por asociado (PK), creado al llegar a la meta. Meta y monto quedan fijos como estaban ese día. Solo lo escriben evaluar_bono_referido() y admin_actualizar_bono_referido().';

alter table public.bonos_referido enable row level security;
revoke all on public.bonos_referido from public, anon, authenticated;
grant select on public.bonos_referido to authenticated;
drop policy if exists bonos_referido_select_admin on public.bonos_referido;
create policy bonos_referido_select_admin on public.bonos_referido
  for select to authenticated using ((select public.es_admin()));

create table if not exists public.historial_bonos_referido (
  id              bigint generated always as identity primary key,
  asociado_id     uuid not null references public.perfiles (id) on delete cascade,
  estado_anterior text,
  estado_nuevo    text not null,
  detalle         text,
  actor_id        uuid references public.perfiles (id) on delete set null,
  created_at      timestamptz not null default now()
);
comment on table public.historial_bonos_referido is 'Cada cambio de estado de un bono de referidos (inmutable; actor null = automático).';
create index if not exists ix_historial_bonos_referido_asociado on public.historial_bonos_referido (asociado_id, created_at desc);

alter table public.historial_bonos_referido enable row level security;
revoke all on public.historial_bonos_referido from public, anon, authenticated;
grant select on public.historial_bonos_referido to authenticated;
drop policy if exists historial_bonos_referido_select_admin on public.historial_bonos_referido;
create policy historial_bonos_referido_select_admin on public.historial_bonos_referido
  for select to authenticated using ((select public.es_admin()));

-- ------------------------------------------------------------
-- 5. Funciones internas
-- ------------------------------------------------------------

/** Código en mayúsculas, sin espacios, guiones ni puntos. */
create or replace function public.normalizar_codigo_referido(p_codigo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(upper(regexp_replace(coalesce(p_codigo, ''), '[\s.\-_]', '', 'g')), '');
$$;
grant execute on function public.normalizar_codigo_referido(text) to authenticated;

/** ¿El código contiene una palabra ofensiva (también con números en vez de letras) o es una palabra reservada? */
create or replace function public.codigo_referido_bloqueado(p_codigo text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_codigo = any (array['ADMIN', 'ADMINISTRADOR', 'SOPORTE', 'GREENALLIANCE', 'COOPERATIVA', 'ASESOR'])
      or exists (
        select 1
        from unnest(array[
          'PUTA', 'PUTO', 'MIERDA', 'MALPARID', 'GONORREA', 'VERGA', 'PIROBO', 'PIROBA',
          'MARICA', 'MARICO', 'PENDEJ', 'CULO', 'CULIAO', 'HPTA', 'HIJUEPUTA', 'HUEVON',
          'GUEVON', 'IMBECIL', 'ESTUPID', 'IDIOTA', 'PERRA', 'ZORRA', 'SEXO', 'PORNO',
          'NAZI', 'NARCO', 'COCAINA', 'MARIHUANA'
        ]) as w(palabra)
        where strpos(p_codigo, w.palabra) > 0
           or strpos(translate(p_codigo, '0134578', 'OIEASTB'), w.palabra) > 0
      );
$$;
grant execute on function public.codigo_referido_bloqueado(text) to authenticated;

/** Código aleatorio de 6 caracteres sin O, 0, I ni 1. */
create or replace function public.generar_codigo_referido()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_codigo text;
begin
  loop
    v_codigo := '';
    for i in 1..6 loop
      v_codigo := v_codigo || substr(v_alfabeto, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not public.codigo_referido_bloqueado(v_codigo);
  end loop;
  return v_codigo;
end;
$$;
revoke all on function public.generar_codigo_referido() from public, anon, authenticated;

/** ¿Puede tener código? Asociado activo, no eliminado. */
create or replace function public.puede_tener_codigo_referido(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles p
    where p.id = p_id and p.rol = 'asociado'::public.rol_usuario and p.activo and p.eliminado_at is null
  );
$$;
revoke all on function public.puede_tener_codigo_referido(uuid) from public, anon, authenticated;

/** ¿Este asociado referido ya cuenta para el bono? */
create or replace function public.referido_es_valido(p_referido uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles p
    where p.id = p_referido
      and p.activo
      and p.eliminado_at is null
      and (
        exists (select 1 from public.procesos_ejecutivos pe
                where pe.asociado_id = p.id and pe.estado >= 'operando'::public.estado_proceso_ejecutivo)
        or exists (select 1 from public.historial_proceso_ejecutivo h
                   where h.asociado_id = p.id and h.estado_nuevo = 'operando'::public.estado_proceso_ejecutivo)
      )
      and not exists (
        select 1 from public.alertas_asociado a
        where a.asociado_id = p.id
          and a.tipo = 'retiro_anticipado'::public.tipo_alerta_asociado
          and a.estado = 'atendida'::public.estado_alerta_asociado
      )
  );
$$;
revoke all on function public.referido_es_valido(uuid) from public, anon, authenticated;

create or replace function public.referidos_validos_interno(p_asociado uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.perfiles p
  where p.referido_por = p_asociado and public.referido_es_valido(p.id);
$$;
revoke all on function public.referidos_validos_interno(uuid) from public, anon, authenticated;

/** Crea el bono (una sola vez) si el asociado ya llegó a la meta vigente. */
create or replace function public.evaluar_bono_referido(p_asociado uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta integer;
  v_monto integer;
  v_total integer;
begin
  if p_asociado is null or not public.puede_tener_codigo_referido(p_asociado) then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('bono_referido:' || p_asociado::text));
  if exists (select 1 from public.bonos_referido b where b.asociado_id = p_asociado) then
    return;   -- bono único por persona
  end if;
  select c.meta, c.monto into v_meta, v_monto from public.configuracion_referidos c where c.id;
  v_total := public.referidos_validos_interno(p_asociado);
  if v_total >= v_meta then
    insert into public.bonos_referido (asociado_id, meta, monto, referidos_al_ganar)
    values (p_asociado, v_meta, v_monto, v_total)
    on conflict (asociado_id) do nothing;
    if found then
      insert into public.historial_bonos_referido (asociado_id, estado_anterior, estado_nuevo, detalle)
      values (p_asociado, null, 'por_revisar', format('Meta alcanzada: %s referidos válidos', v_total));
    end if;
  end if;
end;
$$;
revoke all on function public.evaluar_bono_referido(uuid) from public, anon, authenticated;

-- Cuando un asociado llega a «operando», se revisa a quien lo refirió.
create or replace function public.tr_bono_referido_proceso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.estado >= 'operando'::public.estado_proceso_ejecutivo
     and (tg_op = 'INSERT' or old.estado < 'operando'::public.estado_proceso_ejecutivo) then
    perform public.evaluar_bono_referido((select p.referido_por from public.perfiles p where p.id = new.asociado_id));
  end if;
  return null;
end;
$$;
revoke all on function public.tr_bono_referido_proceso() from public, anon, authenticated;
drop trigger if exists tr_bono_referido_proceso on public.procesos_ejecutivos;
create trigger tr_bono_referido_proceso
  after insert or update of estado on public.procesos_ejecutivos
  for each row execute function public.tr_bono_referido_proceso();

-- ------------------------------------------------------------
-- 6. RPC públicas y del asociado
-- ------------------------------------------------------------
create or replace function public.estado_programa_referidos()
returns table (activo boolean, meta integer, monto integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.activo, c.meta, c.monto from public.configuracion_referidos c where c.id;
$$;
-- anon no ejecuta funciones SECURITY DEFINER: las páginas públicas (/afiliacion,
-- /terminos-referidos) la llaman desde el servidor con el service role.
revoke all on function public.estado_programa_referidos() from public, anon;
grant execute on function public.estado_programa_referidos() to authenticated, service_role;
comment on function public.estado_programa_referidos() is
  'Si el programa de referidos está encendido, la meta y el monto del bono (datos públicos de la campaña).';

/**
 * Asociado en sesión: su código (lo crea la primera vez), si ya lo
 * personalizó, el programa y su avance. 0 filas si no puede tener código.
 */
create or replace function public.mi_codigo_referido()
returns table (
  codigo               text,
  personalizado        boolean,
  programa_activo      boolean,
  meta                 integer,
  monto                integer,
  referidos_validos    integer,
  referidos_en_proceso integer,
  bono_estado          text,
  bono_monto           integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_intentos integer := 0;
begin
  if v_uid is null or not public.puede_tener_codigo_referido(v_uid) then
    return;
  end if;
  while not exists (select 1 from public.codigos_referido c where c.asociado_id = v_uid) loop
    v_intentos := v_intentos + 1;
    if v_intentos > 20 then
      raise exception 'No se pudo generar el código de referido';
    end if;
    begin
      insert into public.codigos_referido (asociado_id, codigo)
      values (v_uid, public.generar_codigo_referido())
      on conflict (asociado_id) do nothing;
    exception when unique_violation then
      null;   -- el código aleatorio ya existía: se intenta otro
    end;
  end loop;

  return query
    select c.codigo,
           c.personalizado_at is not null,
           cfg.activo,
           cfg.meta,
           cfg.monto,
           public.referidos_validos_interno(v_uid),
           ((select count(*) from public.perfiles p
              where p.referido_por = v_uid and p.activo and p.eliminado_at is null
                and not public.referido_es_valido(p.id))
            + (select count(*) from public.solicitudes_afiliacion s
                where s.referido_por = v_uid
                  and s.estado in ('pendiente'::public.estado_afiliacion, 'contactado'::public.estado_afiliacion)))::int,
           b.estado,
           b.monto
    from public.codigos_referido c
    cross join public.configuracion_referidos cfg
    left join public.bonos_referido b on b.asociado_id = v_uid
    where c.asociado_id = v_uid and cfg.id;
end;
$$;
revoke all on function public.mi_codigo_referido() from public, anon;
grant execute on function public.mi_codigo_referido() to authenticated;

/**
 * Personalizar el código una sola vez. Devuelve:
 * 'ok' | 'sin_permiso' | 'ya_personalizado' | 'formato' | 'no_permitido' | 'ocupado' | 'igual'.
 */
create or replace function public.personalizar_codigo_referido(p_codigo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_codigo text := public.normalizar_codigo_referido(p_codigo);
  v_actual public.codigos_referido%rowtype;
begin
  if v_uid is null or not public.puede_tener_codigo_referido(v_uid) then
    return 'sin_permiso';
  end if;
  select * into v_actual from public.codigos_referido c where c.asociado_id = v_uid for update;
  if not found then
    return 'sin_permiso';   -- primero debe ver su código (mi_codigo_referido lo crea)
  end if;
  if v_actual.personalizado_at is not null then
    return 'ya_personalizado';
  end if;
  if v_codigo is null or v_codigo !~ '^[A-Z0-9]{4,12}$' then
    return 'formato';
  end if;
  if v_codigo = v_actual.codigo then
    return 'igual';
  end if;
  if public.codigo_referido_bloqueado(v_codigo) then
    return 'no_permitido';
  end if;
  begin
    update public.codigos_referido c
       set codigo = v_codigo, codigo_anterior = v_actual.codigo, personalizado_at = now()
     where c.asociado_id = v_uid;
  exception when unique_violation then
    return 'ocupado';
  end;
  return 'ok';
end;
$$;
revoke all on function public.personalizar_codigo_referido(text) from public, anon;
grant execute on function public.personalizar_codigo_referido(text) to authenticated;

/**
 * Solo el servidor (service role) al recibir una afiliación: dueño de un
 * código vigente. 0 filas si no existe o si el dueño ya no puede referir.
 */
create or replace function public.referente_de_codigo(p_codigo text)
returns table (asociado_id uuid, cedula text, codigo text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.asociado_id, p.cedula, c.codigo
  from public.codigos_referido c
  join public.perfiles p on p.id = c.asociado_id
  where c.codigo = public.normalizar_codigo_referido(p_codigo)
    and public.puede_tener_codigo_referido(c.asociado_id);
$$;
revoke all on function public.referente_de_codigo(text) from public, anon, authenticated;
grant execute on function public.referente_de_codigo(text) to service_role;

-- ------------------------------------------------------------
-- 7. RPC del admin
-- ------------------------------------------------------------
create or replace function public.admin_configurar_referidos(p_activo boolean, p_meta integer, p_monto integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_referente uuid;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar el programa de referidos';
  end if;
  if p_activo is null or p_meta is null or p_meta not between 1 and 50 then
    raise exception 'La meta debe estar entre 1 y 50 referidos';
  end if;
  if p_monto is null or p_monto not between 0 and 50000000 then
    raise exception 'El monto debe estar entre 0 y 50.000.000';
  end if;
  update public.configuracion_referidos
     set activo = p_activo, meta = p_meta, monto = p_monto,
         actualizado_por = auth.uid(), actualizado_at = now()
   where id;
  -- Si la meta bajó, quien ya la cumple gana su bono ahora.
  for v_referente in select distinct p.referido_por from public.perfiles p where p.referido_por is not null loop
    perform public.evaluar_bono_referido(v_referente);
  end loop;
end;
$$;
revoke all on function public.admin_configurar_referidos(boolean, integer, integer) from public, anon;
grant execute on function public.admin_configurar_referidos(boolean, integer, integer) to authenticated;

/**
 * Cambia el estado de un bono:
 *   por_revisar → verificado (p_texto = forma de pago acordada, obligatoria)
 *   verificado  → pagado     (p_texto = nota o referencia del pago, opcional)
 *   por_revisar | verificado → anulado (p_texto = motivo, obligatorio)
 *   anulado     → por_revisar (p_texto = motivo para reabrir, obligatorio)
 */
create or replace function public.admin_actualizar_bono_referido(p_asociado uuid, p_estado text, p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bono public.bonos_referido%rowtype;
  v_texto text := nullif(btrim(coalesce(p_texto, '')), '');
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar un bono de referidos';
  end if;
  if p_asociado = auth.uid() then
    raise exception 'Nadie cambia un bono a su propio nombre';
  end if;
  select * into v_bono from public.bonos_referido b where b.asociado_id = p_asociado for update;
  if not found then
    raise exception 'Ese asociado no tiene bono de referidos';
  end if;

  if p_estado = 'verificado' and v_bono.estado = 'por_revisar' then
    if v_texto is null or char_length(v_texto) not between 3 and 300 then
      raise exception 'Escriba la forma de pago acordada (3 a 300 caracteres)';
    end if;
    update public.bonos_referido
       set estado = 'verificado', forma_pago = v_texto, verificado_at = now(),
           actualizado_por = auth.uid(), actualizado_at = now()
     where asociado_id = p_asociado;
  elsif p_estado = 'pagado' and v_bono.estado = 'verificado' then
    if v_texto is not null and char_length(v_texto) not between 3 and 500 then
      raise exception 'La nota del pago debe tener entre 3 y 500 caracteres';
    end if;
    update public.bonos_referido
       set estado = 'pagado', pagado_at = now(), nota = coalesce(v_texto, nota),
           actualizado_por = auth.uid(), actualizado_at = now()
     where asociado_id = p_asociado;
  elsif p_estado = 'anulado' and v_bono.estado in ('por_revisar', 'verificado') then
    if v_texto is null or char_length(v_texto) not between 3 and 500 then
      raise exception 'Escriba el motivo (3 a 500 caracteres)';
    end if;
    update public.bonos_referido
       set estado = 'anulado', nota = v_texto, actualizado_por = auth.uid(), actualizado_at = now()
     where asociado_id = p_asociado;
  elsif p_estado = 'por_revisar' and v_bono.estado = 'anulado' then
    if v_texto is null or char_length(v_texto) not between 3 and 500 then
      raise exception 'Escriba el motivo (3 a 500 caracteres)';
    end if;
    update public.bonos_referido
       set estado = 'por_revisar', nota = v_texto, forma_pago = null, verificado_at = null,
           actualizado_por = auth.uid(), actualizado_at = now()
     where asociado_id = p_asociado;
  else
    raise exception 'Ese cambio de estado no está permitido';
  end if;

  insert into public.historial_bonos_referido (asociado_id, estado_anterior, estado_nuevo, detalle, actor_id)
  values (p_asociado, v_bono.estado, p_estado, v_texto, auth.uid());
end;
$$;
revoke all on function public.admin_actualizar_bono_referido(uuid, text, text) from public, anon;
grant execute on function public.admin_actualizar_bono_referido(uuid, text, text) to authenticated;

/** Agregar, corregir o quitar (p_codigo vacío) el código de una solicitud todavía sin aprobar. */
create or replace function public.admin_cambiar_referido_solicitud(p_solicitud uuid, p_codigo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sol public.solicitudes_afiliacion%rowtype;
  v_codigo text := public.normalizar_codigo_referido(p_codigo);
  v_ref_id uuid;
  v_ref_cedula text;
  v_ref_codigo text;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar el código de referido';
  end if;
  select * into v_sol from public.solicitudes_afiliacion s where s.id = p_solicitud for update;
  if not found then
    raise exception 'No encontramos la solicitud';
  end if;
  if v_sol.estado not in ('pendiente'::public.estado_afiliacion, 'contactado'::public.estado_afiliacion) then
    raise exception 'Solo se cambia el código de una solicitud que todavía no se ha aprobado ni rechazado';
  end if;

  if v_codigo is not null then
    select r.asociado_id, r.cedula, r.codigo into v_ref_id, v_ref_cedula, v_ref_codigo
      from public.referente_de_codigo(v_codigo) r;
    if v_ref_id is null then
      raise exception 'Ese código de referido no existe o ya no está vigente';
    end if;
    if v_ref_cedula = v_sol.cedula then
      raise exception 'Una persona no puede usar su propio código de referido';
    end if;
  end if;

  perform set_config('ga.cambiar_referido', 'si', true);
  update public.solicitudes_afiliacion s
     set referido_por = v_ref_id, codigo_referido = v_ref_codigo
   where s.id = p_solicitud;
  perform set_config('ga.cambiar_referido', '', true);
end;
$$;
revoke all on function public.admin_cambiar_referido_solicitud(uuid, text) from public, anon;
grant execute on function public.admin_cambiar_referido_solicitud(uuid, text) to authenticated;

/** Asociados que tienen al menos un referido (o un bono), con su avance y su bono. */
create or replace function public.admin_referidos()
returns table (
  asociado_id          uuid,
  nombre               text,
  cedula               text,
  codigo               text,
  personalizado        boolean,
  referidos_validos    integer,
  referidos_en_proceso integer,
  bono_estado          text,
  bono_monto           integer,
  forma_pago           text,
  nota                 text,
  alcanzado_at         timestamptz,
  pagado_at            timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    return;
  end if;
  return query
    with referentes as (
      select p.referido_por as id from public.perfiles p where p.referido_por is not null
      union
      select s.referido_por from public.solicitudes_afiliacion s
       where s.referido_por is not null
         and s.estado in ('pendiente'::public.estado_afiliacion, 'contactado'::public.estado_afiliacion)
      union
      select b.asociado_id from public.bonos_referido b
    )
    select r.id, p.nombre_completo, p.cedula, c.codigo, c.personalizado_at is not null,
           public.referidos_validos_interno(r.id),
           ((select count(*) from public.perfiles x
              where x.referido_por = r.id and x.activo and x.eliminado_at is null
                and not public.referido_es_valido(x.id))
            + (select count(*) from public.solicitudes_afiliacion s
                where s.referido_por = r.id
                  and s.estado in ('pendiente'::public.estado_afiliacion, 'contactado'::public.estado_afiliacion)))::int,
           b.estado, b.monto, b.forma_pago, b.nota, b.alcanzado_at, b.pagado_at
    from referentes r
    join public.perfiles p on p.id = r.id
    left join public.codigos_referido c on c.asociado_id = r.id
    left join public.bonos_referido b on b.asociado_id = r.id;
end;
$$;
revoke all on function public.admin_referidos() from public, anon;
grant execute on function public.admin_referidos() to authenticated;

/** Las personas que refirió un asociado: asociados y solicitudes en revisión. */
create or replace function public.admin_referidos_de(p_asociado uuid)
returns table (
  persona_id    uuid,
  tipo          text,      -- 'asociado' | 'solicitud'
  nombre        text,
  cedula        text,
  estado        text,      -- estado del proceso ejecutivo, o de la solicitud
  activo        boolean,
  valido        boolean,
  fecha         timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    return;
  end if;
  return query
    select p.id, 'asociado'::text, p.nombre_completo, p.cedula,
           coalesce(pe.estado::text, 'sin_proceso'), p.activo and p.eliminado_at is null,
           public.referido_es_valido(p.id), p.created_at
    from public.perfiles p
    left join public.procesos_ejecutivos pe on pe.asociado_id = p.id
    where p.referido_por = p_asociado
    union all
    select s.id, 'solicitud'::text, s.nombre, s.cedula, s.estado::text, true, false, s.created_at
    from public.solicitudes_afiliacion s
    where s.referido_por = p_asociado
      and s.estado in ('pendiente'::public.estado_afiliacion, 'contactado'::public.estado_afiliacion)
    order by 8;
end;
$$;
revoke all on function public.admin_referidos_de(uuid) from public, anon;
grant execute on function public.admin_referidos_de(uuid) to authenticated;
