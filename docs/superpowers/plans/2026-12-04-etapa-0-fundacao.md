# Central: Etapa 0 (Fundação e conexão). Plano de implementação

*04/12/2026 · status: aprovado pelo Arthur em 04/12; em execução*

**Objetivo:** provar, antes de qualquer tela, que a base existe e que o Claude **lê e grava nela a partir de uma conversa nova na nuvem, aberta pelo celular, neste repositório**.

**Pronto quando:** numa conversa nova (celular → claude.ai/code → este repositório → ambiente `central-projetos`), o Claude responde "quantas tarefas abertas tenho por projeto?" lendo a base e cria uma tarefa que aparece no painel do Supabase.

**Arquitetura da etapa:** Supabase (Postgres + RLS) como base única. O acesso do Claude nesta etapa é o **script `scripts/central`** (o Conector MCP chega na etapa 1). O script usa só `fetch` na API REST do Supabase (PostgREST), sem dependências em tempo de execução. A lógica pura (datas em SP, achar projeto por nome, validações, formatação) fica em `nucleo/`, para o app e o Conector reaproveitarem na etapa 1.

**Ferramentas:** Node 22 + TypeScript, `tsx` (rodar), `vitest` (testes). Supabase pelo conector MCP desta conversa (criar projeto, aplicar migração, rodar verificações).

---

## Decisões desta etapa (confirmadas com o Arthur em 04/12)

| # | Decisão | Por quê |
|---|---|---|
| D1 | **Pausar o projeto "Open CRM"** no Supabase para liberar a vaga grátis | O plano grátis permite 2 projetos ativos por conta, e já há 2 (iQuattro Sistemas e Open CRM). Projeto pausado não conta, não cobra e pode ser reativado pelo painel. |
| D2 | **Status do fluxo do protótipo:** `a_fazer`, `em_andamento` ("Fazendo"), `aguardando`, `concluida`. **Sem** status `sugerida`: sugestões e capturas ficam em `caixa_entrada` e só viram tarefa quando aceitas. | É o fluxo que o Arthur já valida no dia a dia. A especificação é atualizada para refletir isso. |
| D3 | **Chave secreta como segredo de rede** do ambiente de nuvem, injetada no cabeçalho `apikey` só nas chamadas ao Supabase. | O Claude nunca vê a chave, e ela não fica nem em variável nem no repositório. |
| D4 | **Migração dos dados do protótipo só na etapa 1.** A etapa 0 testa com tarefas de teste, que são apagadas no fim. | Evita duas cópias divergindo. |
| D5 | **Chaves novas do Supabase** (`sb_publishable_…` / `sb_secret_…`). A variável passa a se chamar `SUPABASE_SECRET_KEY` (antes `SUPABASE_SERVICE_ROLE_KEY`). | As chaves antigas (`anon`/`service_role`) deixam de funcionar no fim de 2026. A chave nova vai **só** no cabeçalho `apikey`; mandá-la também em `Authorization: Bearer` dá erro. |
| D6 | **Usuário único sem `owner_id` em cada linha.** A tabela `config_central` guarda o `dono_id` (o login do Arthur, criado na etapa 1), e a função `privado.eh_dono()` (fora do schema exposto pela API, ajuste da migração `0002`) libera o acesso na RLS. | É mais simples que `owner_id` por linha e fecha tudo por padrão: enquanto não houver dono, ninguém com login lê nada. O script e o Conector usam a chave secreta, que passa por cima da RLS. |
| D7 | **Ambiente de nuvem próprio, `central-projetos`** (pessoal), em vez de mexer no "Default". | O Default vale para todos os seus repositórios; a chave e a rede do Supabase só interessam a este. Ao abrir uma conversa nova, você escolhe esse ambiente. |
| D8 | **Projetos e clientes têm `uuid` + `slug` legível** (`iquattro`, `injection-a`…). Tarefa **sem cliente** = "Geral" do projeto. | O `slug` é o mesmo id que os documentos e o protótipo já usam. "Geral" é como o protótipo trata projetos sem clientes cadastrados. |

## Regras que o código garante (não só o Claude)

- **Cliente nunca cruza projeto:** FK composta `(cliente_id, projeto_id) → clientes(id, projeto_id)` em `tarefas`, `retornos`, `caixa_entrada`, `relatorios`, `contas_anuncio` e `metricas_campanha`. O script também valida antes e devolve uma mensagem clara.
- **RLS ligada em todas as tabelas**, com o acesso bloqueado para `anon` e liberado só para o dono.
- **Sem segredos no repositório:** `.env*` no `.gitignore`; `.env.example` só com nomes.
- **Datas em `America/Sao_Paulo`:** "hoje" e "atrasada" calculados no fuso de Brasília, no script e na view do banco.

---

## Task 1: Pausar o Open CRM e criar o projeto `central` *(depois do seu ok)*

- [ ] **1.1** Pausar o projeto "Open CRM" (`omfhwhjfmyqtyoqjrbno`) pelo Supabase MCP (`pause_project`). Conferir com `list_projects` que ele ficou `INACTIVE`.
- [ ] **1.2** Consultar o custo de criar o projeto `central` em `sa-east-1` na organização "Arthur Profissional". **Se não for US$ 0, parar e te perguntar.**
- [ ] **1.3** Criar o projeto `central` (`sa-east-1`). Esperar `ACTIVE_HEALTHY`. Anotar o `ref` (o endereço será `https://<ref>.supabase.co`).

> Risco conhecido: no plano grátis, um projeto **sem uso por 7 dias é pausado**. Com uso diário isso não acontece; na etapa 1, o cron diário da Vercel também mantém a base acordada.

## Task 2: Esquema com RLS (testes primeiro)

**Arquivos:** `supabase/migrations/0001_fundacao.sql`, `supabase/testes/0001_verificacoes.sql`

- [ ] **2.1 Teste que falha.** Escrever `supabase/testes/0001_verificacoes.sql`: um bloco `do $$ … $$` que levanta `exception` em qualquer falha e termina com `rollback`, para não deixar lixo. Ele verifica:
  1. Inserir tarefa da Legion com o `cliente_id` de um cliente da Injection → erro de FK.
  2. Inserir duas tarefas com o mesmo `(origem='trello', origem_ref='abc')` → erro de unique.
  3. `status = 'feito'` → erro de check (só valem os 4 status da D2).
  4. Concluir uma tarefa preenche `concluido_em`; voltar para `a_fazer` limpa.
  5. `set local role anon` → `select count(*)` em cada tabela devolve 0 ou erro de permissão.
  6. `set local role authenticated` com um usuário qualquer (não dono) → 0 linhas em `tarefas`.
  7. `v_carga_projeto` devolve as 4 linhas de projeto, inclusive com 0 abertas, e conta como atrasada uma tarefa com prazo de ontem (fuso SP).
  8. Relatório com `semana` que não é segunda-feira → erro de check.
  9. Anexo `html` sem `url https://` → erro de check.

  Rodar com `execute_sql` → falha (tabelas ainda não existem).
- [ ] **2.2 Migração** `0001_fundacao.sql`:

  | Tabela | Colunas principais |
  |---|---|
  | `config_central` | `id bool pk default true check (id)`, `dono_id uuid null` (uma linha só) |
  | `projetos` | `id uuid pk`, `slug text unique`, `nome`, `sigla`, `cor`, `descricao`, `ordem int`, `ativo bool`, `criado_em` |
  | `clientes` | `id`, `projeto_id fk`, `slug unique`, `nome`, `ativo`, `criado_em`, `unique(id, projeto_id)` |
  | `pessoas` | `id`, `nome`, `projeto_id fk null`, `cliente_id null`, `whatsapp text null`, `criado_em` |
  | `tarefas` | `id`, `titulo` (1–200), `descricao`, `projeto_id not null`, `cliente_id null`, `status` (`a_fazer`·`em_andamento`·`aguardando`·`concluida`), `prazo date`, `origem` (`manual`·`trello`·`whatsapp`·`reuniao`·`audio`·`claude`), `origem_ref`, `origem_url`, `mensagem_origem`, `pediu_id → pessoas`, `criado_em`, `atualizado_em`, `concluido_em`. Unique parcial `(origem, origem_ref) where origem_ref is not null` |
  | `retornos` | `id`, `tipo` (`prometido`·`sem_resposta`), `assunto`, `projeto_id`, `cliente_id null`, `pessoa_id null`, `prazo`, `status` (`aberto`·`resolvido`), `criado_em`, `resolvido_em` |
  | `caixa_entrada` | `id`, `texto`, `projeto_id null`, `cliente_id null`, `pessoa_id null`, `origem`, `origem_ref`, `origem_url`, `status` (`nova`·`aceita`·`descartada`), `tarefa_id null`, `retorno_id null`, `criado_em`, `decidido_em`. Unique parcial por `(origem, origem_ref)` |
  | `relatorios` | `id`, `projeto_id`, `cliente_id null`, `semana date` (check: segunda-feira), `investimento numeric`, `resultados numeric`, `tipo_resultado text` ("leads"), `custo_por_resultado numeric`, `variacao_pct numeric`, `feito text`, `proxima text`, `atencao text`, `resumo text`, `status` (`rascunho`·`aprovado`·`enviado`), `enviado_em`, `criado_em`, `atualizado_em`. `unique nulls not distinct (projeto_id, cliente_id, semana)` |
  | `relatorio_anexos` | `id`, `relatorio_id fk on delete cascade`, `tipo` (`pdf`·`html`), `nome`, `storage_path null`, `url null`, `origem` (`automacao`·`manual`), `criado_em`. Check: html exige `url` `https://`; pdf exige `storage_path` ou `url` |
  | `contas_anuncio` | `id`, `projeto_id`, `cliente_id`, `plataforma` (`meta`·`google`), `conta_id`, `nome`, `pagina_id`, `pixel_id`, `padrao_nome`, `ativo`. `unique(plataforma, conta_id)` |
  | `metricas_campanha` | `id`, `conta_anuncio_id fk`, `projeto_id`, `cliente_id`, `data date`, `campanha_id`, `campanha_nome`, `investimento`, `impressoes`, `cliques`, `resultados`, `tipo_resultado`. `unique(conta_anuncio_id, data, campanha_id)` |
  | `sincronizacoes` | `id`, `fonte`, `inicio`, `fim`, `criadas`, `atualizadas`, `erro` |

  Também entram na migração:
  - **Funções:** `hoje_sp()` (data de hoje em São Paulo) e `eh_dono()` (`security definer`, `search_path` fixo).
  - **Triggers:** `atualizado_em`; `concluido_em` (preenche ao concluir, limpa ao reabrir); `resolvido_em`.
  - **RLS:** em todas as tabelas, uma policy `dono` `for all to authenticated using (eh_dono()) with check (eh_dono())`. `revoke all … from anon`.
  - **View `v_carga_projeto`** (`security_invoker`): por projeto, `abertas`, `atrasadas`, `vencem_hoje`, `aguardando`, `retornos_abertos`, `na_caixa`.
  - **Bucket privado** `relatorios` no Storage, para os PDFs da etapa 1.
- [ ] **2.3** Aplicar com `apply_migration`. Rodar `0001_verificacoes.sql` → passa.
- [ ] **2.4** `get_advisors` (security e performance) → nenhum aviso de RLS ou de função com `search_path` solto. Corrigir o que aparecer, numa migração `0002_…` se preciso.

## Task 3: Dados iniciais

**Arquivo:** `supabase/seed.sql`, idempotente (`on conflict (slug) do update`)

- [ ] **3.1** Os 4 projetos, com cor, sigla, ordem e descrição iguais às do protótipo:

  | Projeto | Cor | Sigla | Ordem |
  |---|---|---|---|
  | IQuattro | `#EA580C` | IQ | 1 |
  | Dominit | `#16A34A` | D | 2 |
  | Injection | `#7C3AED` | IN | 3 |
  | Legion Elite | `#0891B2` | LE | 4 |

  Clientes: `injection-a` "Cliente A" e `injection-b` "Cliente B" (provisórios; você renomeia). Pessoas: Flávio e Gustavo (IQuattro), Eduardo (Dominit), Marcos Brito (Injection), Rice Davidson (Legion). A `config_central` começa com `dono_id` nulo.
- [ ] **3.2** Aplicar e conferir: 4 projetos, 2 clientes, 5 pessoas. Rodar o seed de novo → as mesmas contagens, sem duplicar.

## Task 4: Núcleo e script `scripts/central` (testes primeiro)

**Arquivos:** `package.json` (raiz; só `devDependencies`: `tsx`, `vitest`, `typescript`, `@types/node`), `tsconfig.json`, `.env.example`, `nucleo/datas.ts`, `nucleo/nomes.ts`, `nucleo/supabase-rest.ts`, `nucleo/central.ts`, `nucleo/formatar.ts`, `nucleo/*.test.ts`, `scripts/central.ts`, `scripts/central.test.ts`

**Comandos do script** (`npx tsx scripts/central <comando>`; a saída é texto curto em pt-BR, pensado para o Claude ler e para você ler no celular):

| Comando | O que faz |
|---|---|
| `resumo` | Abertas, atrasadas, vencendo hoje e aguardando **por projeto**, mais retornos abertos e itens na caixa. Lista as atrasadas e as de hoje. |
| `tarefas [--projeto X] [--cliente Y] [--status a_fazer,…] [--ate AAAA-MM-DD] [--todas]` | Linhas `- [status] título · Projeto › Cliente · prazo · pediu (id: …)`. Por padrão, só as abertas. |
| `criar-tarefa --titulo "…" --projeto X [--cliente Y] [--prazo AAAA-MM-DD] [--descricao …] [--pediu Nome] [--status …]` | Cria com `origem=claude` e devolve o id. |
| `atualizar-tarefa <id> [--status …] [--prazo …\|--sem-prazo] [--titulo …] [--cliente …]` | Altera a tarefa. |
| `apagar-tarefa <id> --confirmo` | Só para limpar testes. |
| `projeto <X>` | Projeto, clientes, pessoas, carga, tarefas abertas por cliente e retornos. |
| `retornos [--projeto X]` · `criar-retorno --tipo prometido\|sem_resposta --assunto … --projeto X [--pessoa …] [--prazo …]` · `resolver-retorno <id>` | Retornos pendentes. |
| `caixa [--projeto X]` | Itens novos da caixa de entrada. |
| `metricas --cliente Y [--de --ate]` | Investimento, resultados e custo da tabela `metricas_campanha`. Nesta etapa responde "sem métricas ainda". |

**Interfaces do núcleo:**
- `hojeSP(agora?: Date): string` → `AAAA-MM-DD`; `rotuloPrazo(prazo, hoje)` → `{ texto: 'hoje'|'amanhã'|'ontem'|'sex 05'|'—', tom: 'normal'|'hoje'|'atrasada' }`.
- `normalizar(s)` (minúsculas, sem acento); `acharPorNome<T>(itens, termo, campos)` → `{ ok: T } | { erro: string }`. Aceita slug ou nome, sem diferenciar acento nem maiúscula. Se não acha ou fica ambíguo, devolve erro com as opções válidas e sugere a mais parecida.
- `criarClienteRest({ url, chave, fetch })`: `get(tabela, query)`, `post`, `patch`, `delete`. Manda **só** o cabeçalho `apikey`, nunca `Authorization`. Sem `SUPABASE_URL`, falha com mensagem clara. Sem chave, manda um marcador que o proxy do ambiente troca pela chave real.
- `criarCentral(rest, agora)`: `resumo()`, `listarTarefas(f)`, `criarTarefa(i)`, `atualizarTarefa(id, p)`, `verProjeto(x)`, `listarRetornos`, `criarRetorno`, `resolverRetorno`, `listarCaixa`, `verMetricas`. Toda validação acontece aqui; o CLI só traduz argumentos.

- [ ] **4.1 Testes que falham** (`npx vitest run` → FAIL):
  - `datas.test.ts`: `hojeSP(new Date('2026-12-05T02:30:00Z'))` → `'2026-12-04'` (23:30 em SP); rótulos hoje, amanhã, ontem (atrasada), `seg 01` (atrasada), `ter 09` e `—`.
  - `nomes.test.ts`: `'legiao'` acha **Legion Elite** pela parecença e devolve erro com sugestão; `'LEGION'` acha; `'injecao'` → erro contendo "Injection"; `'cliente a'` dentro da Injection acha `injection-a`.
  - `supabase-rest.test.ts`, com `fetch` falso:
    - a requisição tem `apikey` e **não** tem `Authorization`;
    - a URL monta `select`, filtros e ordenação certos;
    - um erro do PostgREST vira uma mensagem legível.
  - `central.test.ts`, com um REST em memória:
    - `criarTarefa` com um cliente da Injection na Legion → erro "O cliente Cliente A é da Injection, não da Legion Elite";
    - `criarTarefa` grava `origem: 'claude'`;
    - título vazio ou prazo `05/12/2026` → erro;
    - `resumo()` agrupa por projeto e mostra 0 nos projetos vazios;
    - `listarTarefas({ projeto: 'legion' })` não traz nada de outro projeto.
  - `central.test.ts` (CLI): `parseArgs` lida com aspas e `--flag valor`; um comando desconhecido mostra a ajuda.
- [ ] **4.2** Implementar até os testes passarem (`npx vitest run` → PASS). Conferir que `npx tsx scripts/central --ajuda` roda.
- [ ] **4.3** `.env.example` com `SUPABASE_URL` e `SUPABASE_SECRET_KEY` (sem valores) e um comentário explicando que, na nuvem, a chave vem do segredo de rede.

## Task 5: Configurar o ambiente de nuvem *(com você, passo a passo)*

- [ ] **5.1** Eu proponho criar o ambiente pessoal **`central-projetos`**, ligado a este repositório:
  - **rede:** só `<ref>.supabase.co`, além dos registros de pacotes (npm), que já vêm liberados;
  - **variável:** `SUPABASE_URL=https://<ref>.supabase.co`, que não é segredo;
  - **script de preparação:** `npm ci`, para os testes rodarem.

  Aparece um pedido de aprovação na tela; **você aprova**. Esta conversa passa a usar a rede do ambiente novo.
- [ ] **5.2** Você pega a **chave secreta** em Supabase → projeto `central` → Settings → API Keys → aba "Publishable and secret API keys" → secret `default` → copiar. Eu abro o **formulário seguro** (host `<ref>.supabase.co`, cabeçalho `apikey`, sem prefixo) e você cola a chave lá. **Nunca no chat.**
- [ ] **5.3** Teste aqui mesmo: `npx tsx scripts/central resumo` → 4 projetos, todos com 0 abertas. Se der 401, espero ~1 min (o proxy demora a pegar a chave) e tento de novo.

## Task 6: Documentação

- [ ] **6.1** `CLAUDE.md`, seção "Onde ficam os dados":
  1. O Conector da Central (a partir da etapa 1).
  2. `npx tsx scripts/central <comando>`, com os comandos mais usados e um exemplo para "quantas tarefas abertas por projeto?" (`resumo`).
  3. Se falhar: diga exatamente o que falta. Sem `SUPABASE_URL`, a conversa não está no ambiente `central-projetos`. Um 401 é a chave do segredo de rede. Um `blocked` é a rede. **Nunca inventar números.**

  Trocar `SUPABASE_SERVICE_ROLE_KEY` por `SUPABASE_SECRET_KEY`. Explicar que as tarefas novas vão para o Supabase, mas que até a etapa 1 o seu dia a dia continua no protótipo.
- [ ] **6.2** `docs/ESPECIFICACAO.md`: status e origens da D2, caixa de entrada no lugar de `sugerida`, e a nova variável da D5. `docs/ETAPAS.md`: etapa 0 🟨 e depois ✅; a linha de rede vira "o host exato `<ref>.supabase.co`" (o ambiente não aceita `*`).
- [ ] **6.3** Reescrever `docs/superpowers/plans/2026-12-04-etapa-1-nucleo.md` conforme a seção "Revisão do plano da etapa 1", abaixo.
- [ ] **6.4** `docs/historico-construcao.md`: registrar a etapa 0. `README.md`: como usar o script.

## Task 7: Branch, PR e teste de aceite

- [ ] **7.1** Commits pequenos na branch **`etapa-0-fundacao`**:
  - `feat(db): esquema da fundação com RLS`;
  - `feat(script): scripts/central e núcleo`;
  - `docs: acesso aos dados e revisão da etapa 1`.

  Push e PR para `main`, com o resumo e a lista de verificações.
- [ ] **7.2** Antes do merge: rodar `npx vitest run`, `0001_verificacoes.sql` e `get_advisors` de novo.
- [ ] **7.3** Faça o merge do PR. Isso é necessário: a conversa nova clona a `main`, e o script precisa estar lá.
- [ ] **7.4 Teste de aceite (você, pelo celular):**
  1. claude.ai/code → nova sessão → repositório `central-projetos` → **ambiente `central-projetos`**.
  2. Pergunte "quantas tarefas abertas tenho por projeto?". Esperado: o Claude roda `scripts/central resumo` e responde com os números da base.
  3. Peça "cria uma tarefa de teste na Legion pra amanhã". Esperado: ela aparece em Supabase → Table Editor → `tarefas`.
  4. Pergunte de novo. A contagem da Legion sobe 1.
- [ ] **7.5** Apagar as tarefas de teste, marcar a etapa 0 ✅ em `ETAPAS.md` e registrar no histórico (commit direto na `main`, por ser contexto).

---

## Revisão do plano da etapa 1 (ajustes pedidos em ETAPAS.md)

Isto será aplicado ao arquivo `2026-12-04-etapa-1-nucleo.md` na Task 6.3. O plano só será executado depois de um novo ok seu.

1. **Repositório:** o app fica em `app/` **deste** repositório. Saem o `git init` e o `gh repo create central` (Task 1, Step 7). Se for rodar local no PC, clone fora do OneDrive (`C:\dev\central-projetos`).
2. **Banco já existe:** a antiga Task 2 (esquema) sai, porque foi feita na etapa 0. Entra uma task curta:
   - você faz o primeiro login por link mágico;
   - o `id` do seu login vai para `config_central.dono_id`;
   - novos cadastros são desligados no painel;
   - os tipos TS são gerados em `app/lib/db/types.ts`.

   Sai o `owner_id` por linha (D6), e com ele a variável `OWNER_USER_ID`.
3. **Domínio:** a Task 3 reaproveita `nucleo/` (datas, nomes, validações), sem duplicar. Status e origens seguem a D2. Saem `sugerida` e os botões "Aceitar/Descartar" do painel da tarefa; o aceitar e descartar passam para a Caixa de entrada.
4. **Chaves:** as variáveis passam a ser `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` e `CENTRAL_MCP_TOKEN` (D5). As do Trello e o `CRON_SECRET` vão para a etapa 2.
5. **Escopo de telas**, no fluxo do protótipo:
   - **Hoje:** KPIs Abertas, Vencem hoje, Atrasadas, Concluídas na semana e Na caixa; listas de atrasadas, hoje, próximos 7 dias e sem prazo; carga por projeto, lida de `v_carga_projeto`.
   - **Projeto:** lista agrupada por cliente, painel da tarefa e nova tarefa com atalhos de prazo (Hoje, Amanhã, Sexta, +1 semana).
   - **Retornos pendentes:** abas "Eu prometi" e "Estão me esperando"; resolver e reabrir; texto pronto para responder.
   - **Caixa de entrada:** captura por texto ou **ditado** (Web Speech API no celular); classificar cada item como tarefa, retorno ou descarte.
   - **Relatórios:**
     - lista por semana;
     - edição dos campos;
     - anexo PDF guardado no Storage (bucket `relatorios`) e anexo HTML por link;
     - "Copiar texto";
     - marcar como enviado.
6. **Sem LLM embutido:** botões **"Perguntar ao Claude"** abrem o claude.ai com a pergunta pronta, incluindo o contexto: projeto, cliente e ids.
7. **Trello sai** (antiga Task 6), porque vai para a etapa 2.
8. **Conector:** ferramentas `resumo_do_dia`, `listar_tarefas`, `criar_tarefa`, `atualizar_tarefa`, `listar_retornos`, `criar_retorno`, `resolver_retorno`, `listar_caixa`, `classificar_item_caixa`, `ver_projeto`, `ver_relatorio` e `salvar_relatorio`. São camadas finas sobre `criarCentral()` do `nucleo/`, com as mesmas regras do script; isso cumpre "Claude e app com os mesmos dados". A autenticação é por token no caminho, respondendo 404 se estiver errado.
9. **Acesso na nuvem:**
   - **`.mcp.json`** na raiz com `"url": "${CENTRAL_MCP_URL}"`;
   - **você** cadastra `CENTRAL_MCP_URL` nas variáveis do ambiente `central-projetos`, porque ela contém o token;
   - eu proponho liberar o domínio da Vercel na rede;
   - o plano B continua sendo o `scripts/central`.
10. **Migração do protótipo**, como task própria e feita uma vez só:
    - ler as coleções do artifact (`db_list`/`db_query`);
    - converter os status (`fazendo` vira `em_andamento`, `feito` vira `concluida`) e as sugestões em `caixa_entrada`;
    - converter os valores dos relatórios de texto ("R$ 1.250") para número;
    - copiar os PDFs dos anexos para o Storage;
    - conferir as contagens contra o protótipo;
    - colocar um aviso "aposentado, use o app" no protótipo.
11. **PWA:** `manifest.webmanifest` e ícones entram na task de publicação.
12. **Rotina de relatórios:** `docs/automacao-relatorios.md` é reescrito para gravar via `salvar_relatorio` no Supabase, e não mais no artifact.
