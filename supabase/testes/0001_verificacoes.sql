-- Verificações do esquema da fundação.
-- Rodar inteiro (execute_sql ou SQL Editor). Tudo acontece numa transação
-- que termina em ROLLBACK: nada fica gravado. Qualquer falha levanta erro.

begin;

do $$
declare
  p_legion uuid := (select id from public.projetos where slug = 'legion');
  p_inj    uuid := (select id from public.projetos where slug = 'injection');
  c_a      uuid := (select id from public.clientes where slug = 'injection-a');
  t_id     uuid;
  n        int;
  ok       boolean;
begin
  if p_legion is null or p_inj is null or c_a is null then
    raise exception 'seed ausente: rode supabase/seed.sql antes';
  end if;

  -- 1. cliente de outro projeto
  ok := false;
  begin
    insert into public.tarefas (titulo, projeto_id, cliente_id) values ('x', p_legion, c_a);
  exception when foreign_key_violation then ok := true;
  end;
  if not ok then raise exception '1: aceitou cliente de outro projeto'; end if;

  -- 2. origem duplicada
  insert into public.tarefas (titulo, projeto_id, origem, origem_ref) values ('a', p_legion, 'trello', 'abc');
  ok := false;
  begin
    insert into public.tarefas (titulo, projeto_id, origem, origem_ref) values ('b', p_legion, 'trello', 'abc');
  exception when unique_violation then ok := true;
  end;
  if not ok then raise exception '2: duplicou origem/origem_ref'; end if;

  -- 3. status fora da lista
  ok := false;
  begin
    insert into public.tarefas (titulo, projeto_id, status) values ('c', p_legion, 'feito');
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception '3: aceitou status inválido'; end if;

  -- 3b. título vazio
  ok := false;
  begin
    insert into public.tarefas (titulo, projeto_id) values ('   ', p_legion);
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception '3b: aceitou título vazio'; end if;

  -- 4. concluido_em
  insert into public.tarefas (titulo, projeto_id) values ('d', p_legion) returning id into t_id;
  update public.tarefas set status = 'concluida' where id = t_id;
  if (select concluido_em from public.tarefas where id = t_id) is null then
    raise exception '4: concluir não preencheu concluido_em';
  end if;
  update public.tarefas set status = 'a_fazer' where id = t_id;
  if (select concluido_em from public.tarefas where id = t_id) is not null then
    raise exception '4: reabrir não limpou concluido_em';
  end if;

  -- 7. view de carga: 4 projetos e atrasada no fuso de SP
  insert into public.tarefas (titulo, projeto_id, prazo) values ('atrasada', p_legion, public.hoje_sp() - 1);
  insert into public.tarefas (titulo, projeto_id, prazo) values ('hoje', p_legion, public.hoje_sp());
  select count(*) into n from public.v_carga_projeto;
  if n <> 4 then raise exception '7: v_carga_projeto devolveu % linhas', n; end if;
  if (select atrasadas from public.v_carga_projeto where slug = 'legion') < 1 then
    raise exception '7: não contou a atrasada';
  end if;
  if (select vencem_hoje from public.v_carga_projeto where slug = 'legion') < 1 then
    raise exception '7: não contou a de hoje';
  end if;
  if (select abertas from public.v_carga_projeto where slug = 'dominit') is null then
    raise exception '7: projeto vazio sem 0';
  end if;

  -- 8. semana do relatório precisa ser segunda-feira
  ok := false;
  begin
    insert into public.relatorios (projeto_id, semana) values (p_legion, date '2026-12-04'); -- sexta
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception '8: aceitou semana que não é segunda'; end if;

  -- 9. anexo html sem https
  insert into public.relatorios (projeto_id, semana) values (p_legion, date '2026-11-30') returning id into t_id;
  ok := false;
  begin
    insert into public.relatorio_anexos (relatorio_id, tipo, nome, url) values (t_id, 'html', 'x', 'http://x');
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception '9: aceitou anexo html sem https'; end if;

  -- 9b. relatório duplicado na mesma semana (cliente nulo)
  ok := false;
  begin
    insert into public.relatorios (projeto_id, semana) values (p_legion, date '2026-11-30');
  exception when unique_violation then ok := true;
  end;
  if not ok then raise exception '9b: duplicou relatório da semana'; end if;

  -- 10. retorno de cliente de outro projeto
  ok := false;
  begin
    insert into public.retornos (tipo, assunto, projeto_id, cliente_id) values ('prometido', 'x', p_legion, c_a);
  exception when foreign_key_violation then ok := true;
  end;
  if not ok then raise exception '10: retorno aceitou cliente de outro projeto'; end if;
end $$;

-- 5. anon não lê nada
set local role anon;
do $$
declare ok boolean := false;
begin
  begin
    perform count(*) from public.tarefas;
  exception when insufficient_privilege then ok := true;
  end;
  if not ok and (select count(*) from public.tarefas) > 0 then
    raise exception '5: anon leu tarefas';
  end if;
end $$;
reset role;

-- 6. usuário logado que não é o dono não vê nada
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';
do $$
begin
  if (select count(*) from public.tarefas) > 0 then raise exception '6: não-dono viu tarefas'; end if;
  if (select count(*) from public.projetos) > 0 then raise exception '6: não-dono viu projetos'; end if;
end $$;
reset role;

select 'todas as verificações passaram' as resultado;

rollback;
