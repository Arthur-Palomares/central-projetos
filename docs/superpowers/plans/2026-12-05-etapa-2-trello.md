# Central: Etapa 2 (Demandas entrando sozinhas: Trello). Plano de implementação

*05/12/2026 · status: implementado na branch `etapa-2-trello` (migração 0005 aplicada), aguardando o ok do Arthur nas decisões abaixo antes do merge*

> O Arthur pediu para seguir com as etapas e deixar para depois o que depende dele. Por isso o código foi escrito junto com o plano. As decisões marcadas **(padrão)** podem mudar sem retrabalho grande; ele aprova ou ajusta no PR.

**Objetivo:** os cards do Trello da IQuattro chegam sozinhos na caixa de entrada como sugestões. Ele aceita ou descarta, e o card aceito continua acompanhando o Trello sem duplicar.

**Pronto quando (teste de aceite):**
- Um card novo no Trello, atribuído a ele, aparece como sugestão no app no dia seguinte.
- Sincronizar de novo não duplica nada.

## Arquitetura

```
Vercel cron (1x/dia, ~6h) ─┐
Botão "Sincronizar agora" ─┼─► nucleo/sinc-trello.ts ──► Supabase
Conector: sincronizar_trello┘        │                    (caixa_entrada, tarefas,
                                     ▼                     sincronizacoes, trello_quadros)
                             nucleo/trello.ts ──► api.trello.com (só leitura)
```

- **Leitura do Trello:** só pelo servidor da Vercel. A chave da API e o token ficam nas variáveis `TRELLO_API_KEY` e `TRELLO_TOKEN`. Elas vão no cabeçalho `Authorization: OAuth …`, nunca na URL.
- **Escrita no Trello:** nenhuma. O token é pedido com escopo `read`.
- **Regras:** num lugar só, `nucleo/sinc-trello.ts`, com testes. O cron, o botão do app e o Conector chamam a mesma função.
- **Agendamento:** um único cron diário (`/api/cron/diario`), que substitui o `manter` da etapa 1. Ele mantém o Supabase acordado e sincroniza o Trello. O plano grátis da Vercel só permite cron 1x por dia.

## Decisões (padrão; ele confirma ou muda)

1. **Quais quadros:** ele escolhe no app, em **Ajustes → Trello**, entre os quadros que o token dele enxerga. Cada quadro fica ligado a um projeto (padrão IQuattro) e, se quiser, a um cliente.
2. **Quais cards** (padrão):
   - só os cards **atribuídos a ele**;
   - ficam de fora os cards em listas com cara de "concluído": nome com *conclu*, *done*, *feito*, *finaliz*, *entregue* ou *arquiv*.
   - Ele pode desligar "só os meus" por quadro. O filtro por listas específicas existe na base (`trello_quadros.listas`), mas não ganha tela nesta etapa.
3. **Card novo:** vira item da caixa (`origem = trello`, `origem_ref = id do card`, link para o card).
   - Texto do item: título do card na primeira linha; depois lista, prazo e descrição.
   - "Virar tarefa" já vem com o prazo do card preenchido.
4. **Card mudou depois de aceito:** o título e o prazo da tarefa seguem o Trello **quando mudam lá**. Se só ele mudou na Central, a edição dele fica: a Central compara com o último valor visto no Trello (`origem_dados`).
5. **Card fechado** (arquivado, excluído, marcado como concluído ou movido para lista de concluído):
   - **a tarefa não é concluída sozinha**;
   - ganha a marca "Fechado no Trello", e o resumo da manhã avisa.
   - Se ainda for sugestão, ela também ganha a marca.
6. **Sugestão descartada não volta,** mesmo que o card mude.
7. **Perdeu acesso:** quando o token é recusado ou ele sai do quadro, o app mostra um aviso na tela Hoje e na Caixa. As tarefas daquele quadro **não** são marcadas como fechadas.
8. **Rotina da manhã do Claude** (padrão: 7h30, todo dia):
   - roda numa sessão na nuvem neste repositório;
   - lê o resumo do dia e a caixa e agrupa as sugestões por projeto e cliente;
   - aponta repetidas e cards fechados no Trello e propõe prazo e título;
   - **não aceita nada sozinha**;
   - avisa no celular.
   - Gasta 1 execução agendada por dia do plano Pro. Ela é criada só depois do ok dele.

## Tarefas

### T1. Base (migração `0005_trello.sql`)
- [x] Tabela `trello_quadros`:
  - colunas `quadro_id` (único), `nome`, `url`, `projeto_id`, `cliente_id` (FK composta com o projeto), `so_meus` (padrão `true`), `listas text[]`, `ativo`, `criado_em`, `atualizado_em`;
  - RLS de dono e trigger de `atualizado_em`.
- [x] `origem_dados jsonb` em `tarefas` e `caixa_entrada`: o último estado visto no Trello (quadro, lista, título, prazo, fechado, motivo).
- [x] `detalhe jsonb` em `sincronizacoes`: quadros, avisos e contagens.
- [x] `classificar_item_caixa` passa a copiar `origem_dados` para a tarefa (o espelho em `rest-memoria` também).

### T2. Cliente do Trello (`nucleo/trello.ts`), testes primeiro
- [x] `eu()`, `quadros()`, `listas(quadro)`, `cartoes(quadro)` e `cartao(id)` (404 = `null`).
- [x] A autenticação vai no cabeçalho `Authorization: OAuth oauth_consumer_key="…", oauth_token="…"`.
- [x] Erros em pt-BR, cada um com seu tipo:
  - **credencial** (401 no `members/me`);
  - **sem_acesso** (401/403/404 no quadro);
  - **limite** (429);
  - **rede**.

### T3. Sincronização (`nucleo/sinc-trello.ts`), testes primeiro
- [x] Abre uma linha em `sincronizacoes` e fecha com fim, contagens, erro e detalhe.
- [x] Para cada quadro ativo: lê listas e cards e filtra (só os meus, listas, concluídos).
- [x] Card sem registro na Central: cria o item na caixa. Um conflito de índice único (duas sincronizações ao mesmo tempo) conta como "já existia".
- [x] Card com sugestão nova: atualiza o texto e os dados.
- [x] Card com tarefa: aplica a comparação de três vias (título e prazo).
- [x] Sugestão descartada ou aceita como retorno: não mexe.
- [x] Tarefas e sugestões abertas cujo card sumiu da lista: consulta o card (até 30 por vez).
  - Fechado ou excluído: ganha a marca.
  - Quadro sem acesso: não mexe.
- [x] Configuração: `quadrosTrello()`, `salvarQuadroTrello()`, `removerQuadroTrello()` e `ultimaSincronizacao()`.

### T4. Texto (Conector e script)
- [x] `central.sincronizarTrello()`: resumo curto da sincronização.
- [x] `resumo()` ganha uma linha do Trello: última sincronização e aviso de erro.
- [x] Tarefas fechadas no Trello saem com "· fechado no Trello" nas listas.
- [x] Nova ferramenta do Conector: `sincronizar_trello`, a 15ª.

### T5. App
- [x] `/api/cron/diario`: `CRON_SECRET`, consulta leve e sincronização quando o Trello está configurado. O `vercel.json` passa a rodar às 9h07 UTC (6h07 em São Paulo).
- [x] **Ajustes → Trello** (`/ajustes`):
  - situação: configurado ou não, usuário do Trello, última sincronização;
  - botão "Sincronizar agora";
  - quadros escolhidos (projeto, cliente, só os meus, ativo, remover);
  - "Adicionar quadro", com a lista vinda do Trello.
- [x] **Caixa:**
  - linha da última sincronização com o botão "Sincronizar agora";
  - item do Trello com link "Abrir no Trello" e a marca "Fechado no Trello";
  - "Virar tarefa" com o prazo do card.
- [x] **Hoje:** aviso quando a última sincronização falhou ou está velha (mais de 36 h).
- [x] **Painel da tarefa:** marca "Fechado no Trello".
- [x] **Modo demonstração:** um Trello falso com quadro, listas e cards, para testar o fluxo inteiro sem conta.

### T6. Documentação
- [x] `.env.example`: `TRELLO_API_KEY` e `TRELLO_TOKEN`.
- [x] [docs/rotina-manha.md](../../rotina-manha.md): o prompt da rotina da manhã.
- [x] `ETAPAS.md` e histórico.
- [x] `projetos/iquattro/README.md`: como a sincronização funciona.

## O que só o Arthur pode fazer

Também está em [docs/pendencias-arthur.md](../../pendencias-arthur.md).

1. **Chave da API do Trello:**
   - trello.com/power-ups/admin → New;
   - workspace pessoal, nome "Central";
   - copiar a **API key**.
2. **Token:** abrir `https://trello.com/1/authorize?expiration=never&scope=read&response_type=token&name=Central&key=<API key>` → Permitir → copiar o token.
3. **Vercel:** `TRELLO_API_KEY` e `TRELLO_TOKEN` (Production, Sensitive) → Redeploy.
4. **No app, Ajustes → Trello:** adicionar o quadro da IQuattro (projeto IQuattro) → Sincronizar agora.
5. **Confirmar as decisões 1 a 8** ou dizer o que muda.
6. **Aprovar a rotina da manhã** (horário). Eu crio o agendamento.

## Teste de aceite (com ele)
1. No dia D, criar um card de teste atribuído a ele no quadro da IQuattro.
2. No dia D+1 de manhã, o card está na Caixa como sugestão do Trello.
3. "Sincronizar agora" duas vezes: continua um item só.
4. Aceitar como tarefa, mudar o prazo do card no Trello e sincronizar: o prazo da tarefa muda.
5. Arquivar o card: a tarefa ganha "Fechado no Trello" e continua aberta.
