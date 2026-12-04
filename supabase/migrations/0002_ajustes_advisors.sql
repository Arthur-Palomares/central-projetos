-- Ajustes pedidos pelos advisors do Supabase após a 0001.

-- 1. eh_dono() sai do schema exposto pela API (public) para um schema privado.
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
    execute format('drop policy dono on public.%I', t);
    execute format(
      'create policy dono on public.%I for all to authenticated using ((select privado.eh_dono())) with check ((select privado.eh_dono()))',
      t
    );
  end loop;
end $$;

drop policy relatorios_dono on storage.objects;
create policy relatorios_dono on storage.objects for all to authenticated
  using (bucket_id = 'relatorios' and (select privado.eh_dono()))
  with check (bucket_id = 'relatorios' and (select privado.eh_dono()));

drop function public.eh_dono();

-- 2. Índices cobrindo as FKs compostas (cliente_id, projeto_id).
drop index if exists public.tarefas_cliente_id_idx;
drop index if exists public.retornos_cliente_id_idx;
drop index if exists public.caixa_entrada_cliente_id_idx;
drop index if exists public.relatorios_cliente_id_idx;
drop index if exists public.contas_anuncio_cliente_id_idx;

create index on public.tarefas (cliente_id, projeto_id);
create index on public.retornos (cliente_id, projeto_id);
create index on public.caixa_entrada (cliente_id, projeto_id);
create index on public.relatorios (cliente_id, projeto_id);
create index on public.contas_anuncio (cliente_id, projeto_id);
create index on public.metricas_campanha (cliente_id, projeto_id);
create index on public.pessoas (cliente_id, projeto_id);
create index on public.config_central (dono_id);
