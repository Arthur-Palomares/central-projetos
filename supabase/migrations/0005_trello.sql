-- Etapa 2: sincronização do Trello (só leitura).
--
-- trello_quadros: quais quadros do Trello entram na Central e em que projeto/cliente.
-- origem_dados:   o último estado visto no Trello (quadro, lista, título, prazo, fechado),
--                 para atualizar a tarefa só quando o card muda lá e manter o que o
--                 Arthur editou na Central.
-- sincronizacoes.detalhe: quadros lidos, avisos e contagens de cada execução.

create table public.trello_quadros (
  id uuid primary key default gen_random_uuid(),
  quadro_id text not null unique check (char_length(btrim(quadro_id)) between 1 and 64),
  nome text not null check (char_length(btrim(nome)) between 1 and 200),
  url text,
  projeto_id uuid not null references public.projetos (id),
  cliente_id uuid,
  so_meus boolean not null default true,
  listas text[],
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id)
);
create index on public.trello_quadros (projeto_id);
create index on public.trello_quadros (cliente_id);

create trigger trello_quadros_atualizado_em before update on public.trello_quadros
  for each row execute function public.tocar_atualizado_em();

alter table public.trello_quadros enable row level security;
create policy dono on public.trello_quadros for all to authenticated
  using ((select privado.eh_dono())) with check ((select privado.eh_dono()));
revoke all on public.trello_quadros from anon;

alter table public.tarefas add column origem_dados jsonb;
alter table public.caixa_entrada add column origem_dados jsonb;
alter table public.sincronizacoes add column detalhe jsonb;

-- Mesma função da 0003, agora levando origem_dados do item para a tarefa.
create or replace function public.classificar_item_caixa(
  p_item uuid,
  p_destino text,
  p_dados jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.caixa_entrada%rowtype;
  v_id uuid;
begin
  select * into v from public.caixa_entrada where id = p_item for update;
  if not found then
    raise exception 'Item da caixa de entrada não encontrado.' using errcode = 'P0002';
  end if;
  if v.status <> 'nova' then
    raise exception 'Este item já foi classificado (%).', v.status using errcode = 'P0001';
  end if;

  if p_destino = 'tarefa' then
    insert into public.tarefas (
      titulo, descricao, projeto_id, cliente_id, status, prazo, pediu_id,
      origem, origem_ref, origem_url, mensagem_origem, origem_dados
    ) values (
      p_dados ->> 'titulo',
      nullif(p_dados ->> 'descricao', ''),
      (p_dados ->> 'projeto_id')::uuid,
      nullif(p_dados ->> 'cliente_id', '')::uuid,
      coalesce(nullif(p_dados ->> 'status', ''), 'a_fazer'),
      nullif(p_dados ->> 'prazo', '')::date,
      nullif(p_dados ->> 'pediu_id', '')::uuid,
      v.origem, v.origem_ref, v.origem_url, v.texto, v.origem_dados
    )
    returning id into v_id;

    update public.caixa_entrada
      set status = 'aceita', tarefa_id = v_id, decidido_em = now()
      where id = p_item;
    return jsonb_build_object('destino', 'tarefa', 'id', v_id);

  elsif p_destino = 'retorno' then
    insert into public.retornos (tipo, assunto, projeto_id, cliente_id, pessoa_id, prazo)
    values (
      coalesce(nullif(p_dados ->> 'tipo', ''), 'sem_resposta'),
      p_dados ->> 'assunto',
      (p_dados ->> 'projeto_id')::uuid,
      nullif(p_dados ->> 'cliente_id', '')::uuid,
      nullif(p_dados ->> 'pessoa_id', '')::uuid,
      nullif(p_dados ->> 'prazo', '')::date
    )
    returning id into v_id;

    update public.caixa_entrada
      set status = 'aceita', retorno_id = v_id, decidido_em = now()
      where id = p_item;
    return jsonb_build_object('destino', 'retorno', 'id', v_id);

  elsif p_destino = 'descartar' then
    update public.caixa_entrada
      set status = 'descartada', decidido_em = now()
      where id = p_item;
    return jsonb_build_object('destino', 'descartar', 'id', p_item);

  else
    raise exception 'Destino inválido: use tarefa, retorno ou descartar.' using errcode = '22023';
  end if;
end;
$$;
