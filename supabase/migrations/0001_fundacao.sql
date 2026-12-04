-- Central de Projetos · etapa 0 · esquema da fundação
-- Usuário único: o acesso por login é liberado só para config_central.dono_id
-- (função eh_dono()). Script, Conector e cron usam a chave secreta, que ignora RLS.

-- ---------------------------------------------------------------- funções base

create or replace function public.hoje_sp()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- ---------------------------------------------------------------- configuração

create table public.config_central (
  id boolean primary key default true check (id),
  dono_id uuid references auth.users (id) on delete set null,
  atualizado_em timestamptz not null default now()
);
insert into public.config_central (id) values (true);

create or replace function public.eh_dono()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.config_central
    where dono_id is not null and dono_id = (select auth.uid())
  )
$$;

-- ---------------------------------------------------------------- cadastro

create table public.projetos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  nome text not null,
  sigla text not null,
  cor text not null check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  descricao text,
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.projetos (id),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  nome text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (id, projeto_id)
);
create index on public.clientes (projeto_id);

create table public.pessoas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  projeto_id uuid references public.projetos (id),
  cliente_id uuid,
  whatsapp text,
  criado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  check (cliente_id is null or projeto_id is not null)
);
create index on public.pessoas (projeto_id);

-- ---------------------------------------------------------------- tarefas

create table public.tarefas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 200),
  descricao text,
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid,
  status text not null default 'a_fazer'
    check (status in ('a_fazer', 'em_andamento', 'aguardando', 'concluida')),
  prazo date,
  origem text not null default 'manual'
    check (origem in ('manual', 'trello', 'whatsapp', 'reuniao', 'audio', 'claude')),
  origem_ref text,
  origem_url text,
  mensagem_origem text,
  pediu_id uuid references public.pessoas (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  concluido_em timestamptz,
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id)
);
create unique index tarefas_origem_ref_uq on public.tarefas (origem, origem_ref) where origem_ref is not null;
create index on public.tarefas (projeto_id, status);
create index on public.tarefas (prazo) where status <> 'concluida';
create index on public.tarefas (cliente_id);
create index on public.tarefas (pediu_id);

create or replace function public.tarefas_concluido_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'concluida' and (tg_op = 'INSERT' or old.status is distinct from 'concluida') then
    new.concluido_em := coalesce(new.concluido_em, now());
  elsif new.status <> 'concluida' then
    new.concluido_em := null;
  end if;
  return new;
end $$;

create trigger tarefas_concluido before insert or update on public.tarefas
  for each row execute function public.tarefas_concluido_em();
create trigger tarefas_atualizado before update on public.tarefas
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------- retornos

create table public.retornos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('prometido', 'sem_resposta')),
  assunto text not null check (char_length(btrim(assunto)) between 1 and 300),
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid,
  pessoa_id uuid references public.pessoas (id) on delete set null,
  prazo date,
  status text not null default 'aberto' check (status in ('aberto', 'resolvido')),
  criado_em timestamptz not null default now(),
  resolvido_em timestamptz,
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id)
);
create index on public.retornos (projeto_id, status);
create index on public.retornos (cliente_id);
create index on public.retornos (pessoa_id);

create or replace function public.retornos_resolvido_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'resolvido' then
    new.resolvido_em := coalesce(new.resolvido_em, now());
  else
    new.resolvido_em := null;
  end if;
  return new;
end $$;

create trigger retornos_resolvido before insert or update on public.retornos
  for each row execute function public.retornos_resolvido_em();

-- ---------------------------------------------------------------- caixa de entrada

create table public.caixa_entrada (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(btrim(texto)) >= 1),
  projeto_id uuid references public.projetos (id),
  cliente_id uuid,
  pessoa_id uuid references public.pessoas (id) on delete set null,
  origem text not null default 'manual'
    check (origem in ('manual', 'trello', 'whatsapp', 'reuniao', 'audio', 'claude')),
  origem_ref text,
  origem_url text,
  status text not null default 'nova' check (status in ('nova', 'aceita', 'descartada')),
  tarefa_id uuid references public.tarefas (id) on delete set null,
  retorno_id uuid references public.retornos (id) on delete set null,
  criado_em timestamptz not null default now(),
  decidido_em timestamptz,
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  check (cliente_id is null or projeto_id is not null)
);
create unique index caixa_origem_ref_uq on public.caixa_entrada (origem, origem_ref) where origem_ref is not null;
create index on public.caixa_entrada (status);
create index on public.caixa_entrada (projeto_id);
create index on public.caixa_entrada (cliente_id);
create index on public.caixa_entrada (pessoa_id);
create index on public.caixa_entrada (tarefa_id);
create index on public.caixa_entrada (retorno_id);

-- ---------------------------------------------------------------- relatórios

create table public.relatorios (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid,
  semana date not null check (extract(isodow from semana) = 1),
  investimento numeric(12, 2),
  resultados numeric(12, 2),
  tipo_resultado text,
  custo_por_resultado numeric(12, 2),
  variacao_pct numeric(7, 2),
  feito text,
  proxima text,
  atencao text,
  resumo text,
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovado', 'enviado')),
  enviado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  unique nulls not distinct (projeto_id, cliente_id, semana)
);
create index on public.relatorios (semana);
create index on public.relatorios (cliente_id);
create trigger relatorios_atualizado before update on public.relatorios
  for each row execute function public.tocar_atualizado_em();

create table public.relatorio_anexos (
  id uuid primary key default gen_random_uuid(),
  relatorio_id uuid not null references public.relatorios (id) on delete cascade,
  tipo text not null check (tipo in ('pdf', 'html')),
  nome text not null,
  storage_path text,
  url text check (url is null or url ~ '^https://'),
  origem text not null default 'manual' check (origem in ('automacao', 'manual')),
  criado_em timestamptz not null default now(),
  check (
    (tipo = 'html' and url is not null)
    or (tipo = 'pdf' and (storage_path is not null or url is not null))
  )
);
create index on public.relatorio_anexos (relatorio_id);

-- ---------------------------------------------------------------- anúncios e métricas

create table public.contas_anuncio (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid not null,
  plataforma text not null check (plataforma in ('meta', 'google')),
  conta_id text not null,
  nome text,
  pagina_id text,
  pixel_id text,
  padrao_nome text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  unique (plataforma, conta_id)
);
create index on public.contas_anuncio (cliente_id);
create index on public.contas_anuncio (projeto_id);

create table public.metricas_campanha (
  id uuid primary key default gen_random_uuid(),
  conta_anuncio_id uuid not null references public.contas_anuncio (id) on delete cascade,
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid not null,
  data date not null,
  campanha_id text not null,
  campanha_nome text,
  investimento numeric(12, 2) not null default 0,
  impressoes bigint,
  cliques bigint,
  resultados numeric(12, 2),
  tipo_resultado text,
  criado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  unique (conta_anuncio_id, data, campanha_id)
);
create index on public.metricas_campanha (cliente_id, data);
create index on public.metricas_campanha (projeto_id);

create table public.sincronizacoes (
  id uuid primary key default gen_random_uuid(),
  fonte text not null,
  inicio timestamptz not null default now(),
  fim timestamptz,
  criadas int not null default 0,
  atualizadas int not null default 0,
  erro text
);
create index on public.sincronizacoes (fonte, inicio desc);

-- ---------------------------------------------------------------- visão de carga

create view public.v_carga_projeto
with (security_invoker = true) as
select
  p.id,
  p.slug,
  p.nome,
  p.cor,
  p.ordem,
  count(t.id) filter (where t.status <> 'concluida')::int as abertas,
  count(t.id) filter (where t.status <> 'concluida' and t.prazo < public.hoje_sp())::int as atrasadas,
  count(t.id) filter (where t.status <> 'concluida' and t.prazo = public.hoje_sp())::int as vencem_hoje,
  count(t.id) filter (where t.status = 'aguardando')::int as aguardando,
  (select count(*) from public.retornos r where r.projeto_id = p.id and r.status = 'aberto')::int as retornos_abertos,
  (select count(*) from public.caixa_entrada c where c.projeto_id = p.id and c.status = 'nova')::int as na_caixa
from public.projetos p
left join public.tarefas t on t.projeto_id = p.id
where p.ativo
group by p.id
order by p.ordem;

-- ---------------------------------------------------------------- segurança

do $$
declare t text;
begin
  foreach t in array array[
    'config_central', 'projetos', 'clientes', 'pessoas', 'tarefas', 'retornos',
    'caixa_entrada', 'relatorios', 'relatorio_anexos', 'contas_anuncio',
    'metricas_campanha', 'sincronizacoes'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy dono on public.%I for all to authenticated using ((select public.eh_dono())) with check ((select public.eh_dono()))',
      t
    );
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

revoke all on public.v_carga_projeto from anon;
revoke execute on function public.eh_dono() from anon, public;
grant execute on function public.eh_dono() to authenticated, service_role;

-- ---------------------------------------------------------------- armazenamento

insert into storage.buckets (id, name, public)
values ('relatorios', 'relatorios', false)
on conflict (id) do nothing;

create policy relatorios_dono on storage.objects for all to authenticated
  using (bucket_id = 'relatorios' and (select public.eh_dono()))
  with check (bucket_id = 'relatorios' and (select public.eh_dono()));
