-- Testes da função classificar_item_caixa (migração 0003).
-- Roda tudo numa transação e desfaz no fim: nada fica gravado.
-- Cada verificação levanta erro se falhar; se chegar ao fim, imprime 'ok'.

begin;

do $$
declare
  v_leg uuid := (select id from public.projetos where slug = 'legion');
  v_inj uuid := (select id from public.projetos where slug = 'injection');
  v_cli_a uuid := (select id from public.clientes where slug = 'injection-a');
  v_item uuid;
  v_res jsonb;
  v_falhou boolean;
begin
  -- 1. vira tarefa: cria a tarefa com o texto como mensagem de origem e marca o item
  insert into public.caixa_entrada (texto, projeto_id, origem)
    values ('Rice: revisar criativos de dezembro', v_leg, 'whatsapp') returning id into v_item;
  v_res := public.classificar_item_caixa(v_item, 'tarefa',
    jsonb_build_object('titulo', 'Revisar criativos', 'projeto_id', v_leg, 'prazo', '2026-12-11'));
  if v_res ->> 'destino' <> 'tarefa' then raise exception '1: destino errado %', v_res; end if;
  if not exists (
    select 1 from public.tarefas t join public.caixa_entrada c on c.tarefa_id = t.id
    where c.id = v_item and c.status = 'aceita' and c.decidido_em is not null
      and t.titulo = 'Revisar criativos' and t.origem = 'whatsapp'
      and t.mensagem_origem = 'Rice: revisar criativos de dezembro' and t.prazo = '2026-12-11'
  ) then raise exception '1: tarefa ou item não ficaram certos'; end if;

  -- 2. item já classificado não classifica de novo
  v_falhou := false;
  begin
    perform public.classificar_item_caixa(v_item, 'descartar');
  exception when others then v_falhou := true;
  end;
  if not v_falhou then raise exception '2: deixou classificar duas vezes'; end if;

  -- 3. tarefa inválida (cliente de outro projeto) não deixa nada meio-feito
  insert into public.caixa_entrada (texto, projeto_id) values ('cliente errado', v_leg) returning id into v_item;
  v_falhou := false;
  begin
    perform public.classificar_item_caixa(v_item, 'tarefa',
      jsonb_build_object('titulo', 'X', 'projeto_id', v_leg, 'cliente_id', v_cli_a));
  exception when foreign_key_violation then v_falhou := true;
  end;
  if not v_falhou then raise exception '3: aceitou cliente de outro projeto'; end if;
  if (select status from public.caixa_entrada where id = v_item) <> 'nova' then
    raise exception '3: o item mudou mesmo com erro';
  end if;

  -- 4. vira retorno (sem_resposta por padrão)
  v_res := public.classificar_item_caixa(v_item, 'retorno',
    jsonb_build_object('assunto', 'Responder o Marcos', 'projeto_id', v_inj, 'cliente_id', v_cli_a));
  if not exists (
    select 1 from public.retornos r join public.caixa_entrada c on c.retorno_id = r.id
    where c.id = v_item and c.status = 'aceita' and r.tipo = 'sem_resposta' and r.status = 'aberto'
  ) then raise exception '4: retorno não ficou certo'; end if;

  -- 5. descartar
  insert into public.caixa_entrada (texto) values ('spam') returning id into v_item;
  perform public.classificar_item_caixa(v_item, 'descartar');
  if (select status from public.caixa_entrada where id = v_item) <> 'descartada' then
    raise exception '5: não descartou';
  end if;

  -- 6. destino inválido
  insert into public.caixa_entrada (texto) values ('x') returning id into v_item;
  v_falhou := false;
  begin
    perform public.classificar_item_caixa(v_item, 'arquivar');
  exception when invalid_parameter_value then v_falhou := true;
  end;
  if not v_falhou then raise exception '6: aceitou destino inválido'; end if;

  -- 7. anon não executa a função
  if has_function_privilege('anon', 'public.classificar_item_caixa(uuid, text, jsonb)', 'execute') then
    raise exception '7: anon pode executar';
  end if;
end $$;

select 'ok' as resultado;

rollback;
