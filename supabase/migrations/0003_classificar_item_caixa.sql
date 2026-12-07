-- Classificar um item da caixa de entrada numa única transação:
-- vira tarefa, vira retorno ou é descartado. Nunca fica meio-feito
-- (a tarefa criada e o item marcado andam juntos, ou nada acontece).
--
-- security invoker: quem chama continua sob a RLS (o Arthur logado no app);
-- o Conector usa a chave secreta e passa por cima da RLS, como no resto.
-- As validações de texto (título, prazo, cliente do projeto) ficam no nucleo/;
-- aqui o banco ainda garante as regras duras (checks e FKs compostas).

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
      origem, origem_ref, origem_url, mensagem_origem
    ) values (
      p_dados ->> 'titulo',
      nullif(p_dados ->> 'descricao', ''),
      (p_dados ->> 'projeto_id')::uuid,
      nullif(p_dados ->> 'cliente_id', '')::uuid,
      coalesce(nullif(p_dados ->> 'status', ''), 'a_fazer'),
      nullif(p_dados ->> 'prazo', '')::date,
      nullif(p_dados ->> 'pediu_id', '')::uuid,
      v.origem, v.origem_ref, v.origem_url, v.texto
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

revoke execute on function public.classificar_item_caixa(uuid, text, jsonb) from public, anon;
grant execute on function public.classificar_item_caixa(uuid, text, jsonb) to authenticated, service_role;
