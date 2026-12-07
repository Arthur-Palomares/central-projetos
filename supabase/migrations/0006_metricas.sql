-- Etapa 3: métricas de anúncios (Meta) e resultado principal por conta.
--
-- contas_anuncio.resultado_principal: os tipos de resultado (como o Meta chama, sem o
--   prefixo "actions:"/"conversions:") que contam como "o resultado" da conta. O custo
--   por resultado usa só esses. rotulo_resultado: como chamar na tela ("leads").
-- contas_anuncio.coletado_ate / coletado_em: até que dia os números foram gravados e
--   quando. Servem para avisar quando a coleta parou, mesmo sem gasto no período.
-- metricas_campanha.resultados_tipo: todos os resultados do dia por tipo.
--   metricas_campanha.resultados = só o resultado principal (somas simples).
-- gravar_metricas: grava um período inteiro de uma conta, substituindo o que havia.

alter table public.contas_anuncio
  add column resultado_principal text[] not null default '{}',
  add column rotulo_resultado text not null default 'resultados'
    check (char_length(btrim(rotulo_resultado)) between 1 and 40),
  add column coletado_ate date,
  add column coletado_em timestamptz;

alter table public.metricas_campanha
  add column resultados_tipo jsonb not null default '{}'::jsonb,
  add column status text,
  add column atualizado_em timestamptz not null default now();

create trigger metricas_campanha_atualizado before update on public.metricas_campanha
  for each row execute function public.tocar_atualizado_em();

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

  delete from public.metricas_campanha
    where conta_anuncio_id = p_conta and data between p_de and p_ate;

  for l in select * from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) loop
    v_data := (l ->> 'data')::date;
    if v_data is null or v_data < p_de or v_data > p_ate then
      raise exception 'Linha fora do período (% a %): %.', p_de, p_ate, l ->> 'data' using errcode = '22023';
    end if;
    insert into public.metricas_campanha (
      conta_anuncio_id, projeto_id, cliente_id, data, campanha_id, campanha_nome, status,
      investimento, impressoes, cliques, resultados, tipo_resultado, resultados_tipo
    ) values (
      p_conta, c.projeto_id, c.cliente_id, v_data,
      l ->> 'campanha_id',
      nullif(l ->> 'campanha_nome', ''),
      nullif(l ->> 'status', ''),
      coalesce((l ->> 'investimento')::numeric, 0),
      (l ->> 'impressoes')::bigint,
      (l ->> 'cliques')::bigint,
      (l ->> 'resultados')::numeric,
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
    'conta', c.conta_id, 'de', p_de, 'ate', p_ate, 'investimento', v_inv
  ));

  return jsonb_build_object('linhas', n, 'investimento', v_inv, 'de', p_de, 'ate', p_ate);
end;
$$;

revoke execute on function public.gravar_metricas(uuid, date, date, jsonb) from public, anon;
grant execute on function public.gravar_metricas(uuid, date, date, jsonb) to authenticated, service_role;

-- Dados: a conta Meta da IQuattro (única desta etapa) e o fim dos clientes de exemplo.
insert into public.clientes (projeto_id, slug, nome)
select p.id, 'iquattro-propria', 'IQuattro' from public.projetos p
where p.slug = 'iquattro'
  and not exists (select 1 from public.clientes c where c.projeto_id = p.id and c.nome = 'IQuattro');

insert into public.contas_anuncio (projeto_id, cliente_id, plataforma, conta_id, nome, resultado_principal, rotulo_resultado)
select p.id, c.id, 'meta', '697545831375214', 'CA - iQuattro Main',
  array['offsite_conversion.fb_pixel_lead', 'offsite_conversion.fb_pixel_custom.LeadComunidade'], 'leads'
from public.projetos p
join public.clientes c on c.projeto_id = p.id and c.nome = 'IQuattro'
where p.slug = 'iquattro'
on conflict (plataforma, conta_id) do nothing;

update public.clientes set ativo = false
where nome in ('Cliente A', 'Cliente B')
  and projeto_id = (select id from public.projetos where slug = 'injection');
