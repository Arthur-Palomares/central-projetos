-- Etapa 3.1: métricas por anúncio (campanha → conjunto → anúncio) e criativos.
--
-- metricas_anuncio: uma linha por conta, dia e anúncio. Conjunto, campanha e conta são
--   somas. Substitui metricas_campanha, que deixa de ser gravada (o histórico é puxado
--   de novo, por anúncio).
-- criativos: o que aparece de cada anúncio (miniatura, texto, links). A miniatura do Meta
--   expira em poucos dias; o app guarda uma cópia no bucket "criativos" (miniatura_path).
-- gravar_metricas: mesma assinatura, agora grava por anúncio (substitui o período inteiro).
-- gravar_criativos: atualiza os criativos de uma conta sem perder a cópia da miniatura.

create table public.metricas_anuncio (
  id uuid primary key default gen_random_uuid(),
  conta_anuncio_id uuid not null references public.contas_anuncio (id) on delete cascade,
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid not null,
  data date not null,
  campanha_id text not null,
  campanha_nome text,
  conjunto_id text not null,
  conjunto_nome text,
  anuncio_id text not null,
  anuncio_nome text,
  status text,
  investimento numeric(12, 2) not null default 0,
  impressoes bigint,
  cliques bigint,
  tipo_resultado text,
  resultados_tipo jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  unique (conta_anuncio_id, data, anuncio_id)
);
create index metricas_anuncio_cliente_projeto_idx on public.metricas_anuncio (cliente_id, projeto_id);
create index metricas_anuncio_projeto_idx on public.metricas_anuncio (projeto_id);

create table public.criativos (
  id uuid primary key default gen_random_uuid(),
  conta_anuncio_id uuid not null references public.contas_anuncio (id) on delete cascade,
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid not null,
  anuncio_id text not null,
  criativo_id text,
  tipo text,
  titulo text,
  texto text,
  miniatura_url text,
  miniatura_path text,
  link_facebook text check (link_facebook is null or link_facebook like 'https://%'),
  link_instagram text check (link_instagram is null or link_instagram like 'https://%'),
  atualizado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  unique (conta_anuncio_id, anuncio_id)
);
create index criativos_cliente_projeto_idx on public.criativos (cliente_id, projeto_id);
create index criativos_projeto_idx on public.criativos (projeto_id);

create trigger criativos_atualizado before update on public.criativos
  for each row execute function public.tocar_atualizado_em();

do $$
declare t text;
begin
  foreach t in array array['metricas_anuncio', 'criativos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy dono on public.%I for all to authenticated using ((select privado.eh_dono())) with check ((select privado.eh_dono()))',
      t
    );
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- gravar_metricas passa a gravar por anúncio.
create or replace function public.gravar_metricas(
  p_conta uuid,
  p_de date,
  p_ate date,
  p_linhas jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c public.contas_anuncio%rowtype;
  l jsonb;
  n int := 0;
  v_inv numeric := 0;
  v_data date;
begin
  select * into c from public.contas_anuncio where id = p_conta for update;
  if not found then
    raise exception 'Conta de anúncio não encontrada.' using errcode = 'P0002';
  end if;
  if not c.ativo then
    raise exception 'A conta % está desativada na Central.', coalesce(c.nome, c.conta_id) using errcode = 'P0001';
  end if;
  if p_de is null or p_ate is null or p_de > p_ate then
    raise exception 'Período inválido: de % até %.', p_de, p_ate using errcode = '22023';
  end if;
  if p_ate > public.hoje_sp() then
    raise exception 'O período não pode passar de hoje (%).', public.hoje_sp() using errcode = '22023';
  end if;
  if p_ate - p_de > 92 then
    raise exception 'Período longo demais (máximo 93 dias por vez).' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_linhas, '[]'::jsonb)) <> 'array' then
    raise exception 'As linhas precisam vir numa lista.' using errcode = '22023';
  end if;

  delete from public.metricas_anuncio
    where conta_anuncio_id = p_conta and data between p_de and p_ate;

  for l in select * from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) loop
    v_data := (l ->> 'data')::date;
    if v_data is null or v_data < p_de or v_data > p_ate then
      raise exception 'Linha fora do período (% a %): %.', p_de, p_ate, l ->> 'data' using errcode = '22023';
    end if;
    if coalesce(l ->> 'anuncio_id', '') = '' or coalesce(l ->> 'conjunto_id', '') = '' or coalesce(l ->> 'campanha_id', '') = '' then
      raise exception 'Cada linha precisa de campanha_id, conjunto_id e anuncio_id.' using errcode = '22023';
    end if;
    insert into public.metricas_anuncio (
      conta_anuncio_id, projeto_id, cliente_id, data,
      campanha_id, campanha_nome, conjunto_id, conjunto_nome, anuncio_id, anuncio_nome, status,
      investimento, impressoes, cliques, tipo_resultado, resultados_tipo
    ) values (
      p_conta, c.projeto_id, c.cliente_id, v_data,
      l ->> 'campanha_id', nullif(l ->> 'campanha_nome', ''),
      l ->> 'conjunto_id', nullif(l ->> 'conjunto_nome', ''),
      l ->> 'anuncio_id', nullif(l ->> 'anuncio_nome', ''),
      nullif(l ->> 'status', ''),
      coalesce((l ->> 'investimento')::numeric, 0),
      (l ->> 'impressoes')::bigint,
      (l ->> 'cliques')::bigint,
      nullif(l ->> 'tipo_resultado', ''),
      coalesce(l -> 'resultados_tipo', '{}'::jsonb)
    );
    n := n + 1;
    v_inv := v_inv + coalesce((l ->> 'investimento')::numeric, 0);
  end loop;

  update public.contas_anuncio
    set coletado_ate = greatest(coalesce(coletado_ate, p_ate), p_ate), coletado_em = now()
    where id = p_conta;

  insert into public.sincronizacoes (fonte, fim, criadas, detalhe)
  values ('meta', now(), n, jsonb_build_object(
    'conta', c.conta_id, 'de', p_de, 'ate', p_ate, 'investimento', v_inv, 'nivel', 'anuncio'
  ));

  return jsonb_build_object('linhas', n, 'investimento', v_inv, 'de', p_de, 'ate', p_ate);
end;
$$;

-- gravar_criativos: um item por anúncio. Mantém a cópia da miniatura enquanto o
-- criativo for o mesmo; se o anúncio trocou de criativo, a cópia é refeita.
create or replace function public.gravar_criativos(p_conta uuid, p_itens jsonb default '[]'::jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c public.contas_anuncio%rowtype;
  i jsonb;
  n int := 0;
begin
  select * into c from public.contas_anuncio where id = p_conta;
  if not found then
    raise exception 'Conta de anúncio não encontrada.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(coalesce(p_itens, '[]'::jsonb)) <> 'array' then
    raise exception 'Os criativos precisam vir numa lista.' using errcode = '22023';
  end if;
  for i in select * from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) loop
    if coalesce(i ->> 'anuncio_id', '') = '' then
      raise exception 'Cada criativo precisa do anuncio_id.' using errcode = '22023';
    end if;
    insert into public.criativos as cr (
      conta_anuncio_id, projeto_id, cliente_id, anuncio_id, criativo_id, tipo, titulo, texto,
      miniatura_url, link_facebook, link_instagram
    ) values (
      p_conta, c.projeto_id, c.cliente_id, i ->> 'anuncio_id',
      nullif(i ->> 'criativo_id', ''), nullif(i ->> 'tipo', ''), nullif(i ->> 'titulo', ''), nullif(i ->> 'texto', ''),
      nullif(i ->> 'miniatura_url', ''), nullif(i ->> 'link_facebook', ''), nullif(i ->> 'link_instagram', '')
    )
    on conflict (conta_anuncio_id, anuncio_id) do update set
      criativo_id = excluded.criativo_id,
      tipo = coalesce(excluded.tipo, cr.tipo),
      titulo = excluded.titulo,
      texto = excluded.texto,
      miniatura_url = coalesce(excluded.miniatura_url, cr.miniatura_url),
      miniatura_path = case when excluded.criativo_id is distinct from cr.criativo_id then null else cr.miniatura_path end,
      link_facebook = coalesce(excluded.link_facebook, cr.link_facebook),
      link_instagram = coalesce(excluded.link_instagram, cr.link_instagram);
    n := n + 1;
  end loop;
  return jsonb_build_object('criativos', n);
end;
$$;

revoke execute on function public.gravar_criativos(uuid, jsonb) from public, anon;
grant execute on function public.gravar_criativos(uuid, jsonb) to authenticated, service_role;

-- Bucket privado das miniaturas (só imagem, até 5 MB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('criativos', 'criativos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy criativos_dono on storage.objects for all to authenticated
  using (bucket_id = 'criativos' and (select privado.eh_dono()))
  with check (bucket_id = 'criativos' and (select privado.eh_dono()));
