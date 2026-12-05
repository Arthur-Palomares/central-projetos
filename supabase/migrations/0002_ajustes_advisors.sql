-- Ajustes pedidos pelos advisors do Supabase após a 0001.
-- Versão sem DROP: altera as policies no lugar e só acrescenta índices.

-- 1. eh_dono() passa a viver num schema privado, fora da API (public).
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated, service_role;

create or replace function privado.eh_dono()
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
revoke execute on function privado.eh_dono() from public, anon;
grant execute on function privado.eh_dono() to authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array[
    'config_central', 'projetos', 'clientes', 'pessoas', 'tarefas', 'retornos',
    'caixa_entrada', 'relatorios', 'relatorio_anexos', 'contas_anuncio',
    'metricas_campanha', 'sincronizacoes'
  ] loop
    execute format(
      'alter policy dono on public.%I using ((select privado.eh_dono())) with check ((select privado.eh_dono()))',
      t
    );
  end loop;
end $$;

alter policy relatorios_dono on storage.objects
  using (bucket_id = 'relatorios' and (select privado.eh_dono()))
  with check (bucket_id = 'relatorios' and (select privado.eh_dono()));

-- A antiga public.eh_dono() fica sem uso e sem permissão de execução pela API.
revoke execute on function public.eh_dono() from public, anon, authenticated;

-- 2. Índices cobrindo as FKs compostas (cliente_id, projeto_id).
create index if not exists tarefas_cliente_projeto_idx on public.tarefas (cliente_id, projeto_id);
create index if not exists retornos_cliente_projeto_idx on public.retornos (cliente_id, projeto_id);
create index if not exists caixa_cliente_projeto_idx on public.caixa_entrada (cliente_id, projeto_id);
create index if not exists relatorios_cliente_projeto_idx on public.relatorios (cliente_id, projeto_id);
create index if not exists contas_cliente_projeto_idx on public.contas_anuncio (cliente_id, projeto_id);
create index if not exists metricas_cliente_projeto_idx on public.metricas_campanha (cliente_id, projeto_id);
create index if not exists pessoas_cliente_projeto_idx on public.pessoas (cliente_id, projeto_id);
create index if not exists config_dono_idx on public.config_central (dono_id);
