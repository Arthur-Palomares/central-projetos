# Central: Etapa 1 (Núcleo conectado). Plano de implementação

*04/12/2026 · revisado na etapa 0 · status: aguardando ok do Arthur antes de executar*

> Esta versão substitui o plano original (escrito antes da [ESPECIFICACAO.md](../../ESPECIFICACAO.md)). As mudanças estão listadas no fim, em "O que mudou em relação ao plano original".

**Objetivo:** o Arthur troca o protótipo pelo app e conversa com o Claude sobre os mesmos dados, no chat do Claude ou numa conversa neste repositório.

**Pronto quando:**
- Ele cria uma tarefa pelo Claude no celular, tanto no chat quanto numa conversa no repositório, e a vê no app.
- Ele conclui a tarefa no app, e o Claude deixa de listá-la.

**Arquitetura:**
- **App:** Next.js (App Router) em `app/`, publicado na Vercel.
- **Base:** o Supabase `central` da etapa 0. O esquema não muda; podem entrar só migrações pequenas.
- **Regras de negócio:** ficam no `nucleo/` da raiz (`criarCentral`). O Conector MCP, o script e as server actions do app chamam o mesmo núcleo, e assim o Claude e o app nunca divergem.
- **No navegador:** o app lê com a chave publicável e o login do Arthur, sob RLS.
- **No servidor:** o Conector usa a chave secreta.

**Stack:**
- Next.js 15 + TypeScript + Tailwind 4;
- `@supabase/ssr` + `@supabase/supabase-js`;
- `zod`;
- `mcp-handler` + `@modelcontextprotocol/sdk`;
- Vitest + Testing Library;
- Lucide;
- Vercel (plano grátis).

## Restrições globais

- **Não usar o n8n.** Contas do Arthur, planos grátis. Segredos só em variáveis de ambiente.
- **Fuso `America/Sao_Paulo`** (`nucleo/datas.ts`). Interface em pt-BR, datas `dd/MM`, "sex 05", moeda `R$`.
- **Usuário único:** a RLS usa `privado.eh_dono()`, que compara o login com `config_central.dono_id`. Não existe `owner_id` por linha nem a variável `OWNER_USER_ID`.
- **Status:** `a_fazer`, `em_andamento` ("Fazendo"), `aguardando`, `concluida` ("Feito"). Não existe status `sugerida`: as sugestões vivem na `caixa_entrada`.
- **Origens:** `manual`, `trello`, `whatsapp`, `reuniao`, `audio`, `claude`.
- **Projetos fixos** (cor e sigla): IQuattro `#EA580C` IQ · Dominit `#16A34A` D · Injection `#7C3AED` IN · Legion Elite `#0891B2` LE.
- **Design system:**
  - estilo "Data-Dense Dashboard", **tema escuro padrão** com alternância;
  - fontes Fira Sans (texto) e Fira Code (números);
  - cor principal `#1E40AF`/`#3B82F6` e destaque âmbar `#D97706`/`#F59E0B`;
  - ícones Lucide, **nunca emoji**;
  - toque mínimo de 44 px; sem rolagem horizontal em 375 px; tabelas viram cartões abaixo de 768 px.
  - Referências: [mockups/telas-v3-notion.html](../../mockups/telas-v3-notion.html) e o protótipo [prototipo/index.html](../../../prototipo/index.html), que tem os fluxos validados.
- **Sem LLM embutido:** os botões "Perguntar ao Claude" abrem `https://claude.ai/new?q=<pergunta com contexto>`.
- **Variáveis:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CENTRAL_MCP_TOKEN`.
- **Para rodar local no PC:** clone fora do OneDrive (`C:\dev\central-projetos`).

## Pontos de atenção na revisão

1. **Virada do dia:** um prazo `2026-12-05` visto às 23:30 de 04/12 é "amanhã". Já está coberto em `nucleo/datas.test.ts`.
2. **Mesma resposta nos dois lados:** a tela Hoje e o `resumo_do_dia` contam igual porque usam a mesma `v_carga_projeto`. Um teste compara os números das duas sobre a mesma base em memória.
3. **Cliente de outro projeto:** quem recusa é a FK composta, e a mensagem vem do `nucleo/`, idêntica no app e no Conector.
4. **Token do MCP errado ou ausente:** a resposta é 404 e nenhuma ferramenta roda. Teste em `mcp-route.test.ts`.
5. **Migração do protótipo:** as contagens por coleção batem antes de o protótipo ser aposentado.

---

### Task 1: Base do app

**Arquivos:** `app/` (create-next-app), `app/.env.example`, `app/vitest.config.ts`, `app/app/globals.css`, `app/app/layout.tsx`, `app/lib/utils.ts` (+ teste)

- [x] `npx create-next-app@latest app --ts --tailwind --app --eslint --src-dir=false --import-alias "@/*"`. Instalar Supabase, zod, Lucide, mcp-handler, o SDK do MCP e o Vitest.
- [x] Configurar o `tsconfig`/Vitest para importar `../nucleo` (alias `@nucleo/*`).
- [x] **Teste que falha:** `cn('a', false, null, 'b')` → `'a b'`. Implementar `cn`.
- [x] Tokens CSS copiados do mockup (`--bg --side --card --hover --fg --fg2 --mut --line --pri --pri-bg --acc --acc-bg --ok --ok-bg --bad --bad-bg`): escuro em `:root`, claro em `[data-theme="light"]`.
- [x] `layout.tsx` com `lang="pt-BR"`, fontes Fira e o tema lido do cookie `tema`.
- [x] `npx vitest run` e `npm run build` passam. Commit `chore(app): base do app`.

### Task 2: Login, dono e tipos

**Arquivos:** `app/lib/supabase/{server,browser,admin}.ts`, `app/middleware.ts`, `app/app/login/page.tsx`, `app/app/auth/callback/route.ts`, `app/lib/db/types.ts`

- [x] Login por **link mágico**. O `middleware` manda para `/login` quem está sem sessão.
- [ ] **Com o Arthur:**
  1. primeiro login;
  2. `update config_central set dono_id = '<id do login>'`;
  3. **desligar novos cadastros** em Supabase → Auth → Providers;
  4. conferir que ele vê os 4 projetos e que outro usuário não vê nada.
- [x] Gerar `types.ts` (Supabase MCP `generate_typescript_types`). `supabaseAdmin()` só em código de servidor, com `import 'server-only'`.
- [x] Commit `feat(app): login e dono`.

### Task 3: Casca e navegação

**Arquivos:** `app/app/(app)/layout.tsx`, `app/components/shell/{Sidebar,BottomNav,ThemeToggle}.tsx`

- [x] **Desktop:**
  - barra lateral com busca, Hoje, Caixa de entrada (com contador), Retornos (com contador), Campanhas ("etapa 3"), Relatórios;
  - os projetos com sigla, cor e contagem de abertas.
- [x] **Celular:** barra inferior com Hoje · Projetos · Caixa · Retornos · Relatórios.
- [x] Verificar no navegador em 1280 e 375 px: sem rolagem horizontal e com o tema alternando. Commit.

### Task 4: Hoje e Projeto

**Arquivos:** `app/app/(app)/page.tsx`, `app/app/(app)/p/[slug]/page.tsx`, `app/app/(app)/actions.ts`, `app/components/tarefas/*`

- [x] **Teste que falha** `PainelTarefa.test.tsx`:
  - uma tarefa do Trello com `origem_url` mostra "Abrir no Trello";
  - "Marcar como feita" chama `onConcluir(id)`;
  - a troca de cliente só oferece clientes do projeto.
- [x] **Hoje:**
  - KPIs Abertas, Vencem hoje, Atrasadas, Concluídas na semana e Na caixa;
  - listas de atrasadas, hoje, próximos 7 dias e sem prazo;
  - filtro por projeto em chips;
  - barras "Carga por projeto" vindas de `v_carga_projeto`, na cor do projeto e com o número ao lado.
- [x] **Projeto:**
  - capa com a cor do projeto e KPIs;
  - lista agrupada por cliente, com "Geral" por último;
  - painel da tarefa, à direita no desktop e como folha de baixo no celular, com status, prazo, cliente, título, descrição e origem;
  - **Nova tarefa** com atalhos de prazo (Hoje · Amanhã · Sexta · +1 semana) e quem pediu.
- [x] Botão **"Perguntar ao Claude"** no projeto e na tarefa.
- [x] As server actions chamam o `criarCentral()` do núcleo sobre um `Rest` com a sessão do usuário. Commit.

### Task 5: Retornos pendentes

- [x] **Teste que falha:** o texto pronto para responder muda conforme o tipo, `prometido` ou `sem_resposta`, como no protótipo.
- [x] Tela com abas "Eu prometi" e "Estão me esperando", ordenada por prazo. Ações: criar, resolver, reabrir e **copiar resposta pronta**.
- [x] Mostrar "ver resolvidos". Commit.

### Task 6: Caixa de entrada

- [x] **Captura rápida:** texto, ou **ditado** pelo microfone com a Web Speech API (`pt-BR`), com projeto e pessoa opcionais.
- [x] **Classificar** cada item:
  - **virar tarefa:** abre "Nova tarefa" preenchida; ao salvar, o item fica `aceita` e guarda o `tarefa_id`;
  - **virar retorno** (`sem_resposta`);
  - **descartar.**
- [x] **Teste que falha:** aceitar cria a tarefa e marca o item numa única ação, sem deixar meio-feito. Commit.

### Task 7: Relatórios

- [x] Lista agrupada por semana (segunda-feira), com rascunho ou enviado e o número de anexos.
- [x] Edição dos campos: investimento, resultados, custo, variação, "o que fizemos", "próxima semana" e "ponto de atenção".
- [x] **Anexos:**
  - **PDF:** upload para o bucket `relatorios` (privado); abre por URL assinada.
  - **HTML:** link `https://`.
- [x] **Copiar texto** (formato WhatsApp) e **Marcar enviado** / **Voltar a rascunho**.
- [x] **Teste que falha:** "Copiar texto" junta "o que fizemos" e "próxima semana" item a item, como o protótipo. Commit.

### Task 8: Conector da Central (MCP)

**Arquivos:** `app/lib/mcp/ferramentas.ts` (+ teste), `app/app/api/mcp/[token]/[transport]/route.ts`, `app/app/api/mcp/mcp-route.test.ts`

- [x] **Ferramentas** (descrições em pt-BR, schemas zod), cada uma uma camada fina sobre `criarCentral()`:
  - `resumo_do_dia`, `listar_tarefas`, `criar_tarefa`, `atualizar_tarefa`;
  - `listar_retornos`, `criar_retorno`, `resolver_retorno`;
  - `listar_caixa`, `classificar_item_caixa`;
  - `ver_projeto`, `ver_relatorio`, `salvar_relatorio`.
- [x] **Novas no núcleo, com teste primeiro:**
  - `classificarItemCaixa`;
  - `verRelatorio`;
  - `salvarRelatorio`: faz upsert por (projeto, cliente, segunda-feira), sempre `rascunho`, e anexos via URL. **Nunca envia nada.**
- [x] **Rota:** compara o token com `CENTRAL_MCP_TOKEN` em tempo constante; se não bater, responde 404. O token nunca vai para os logs.
- [x] **Teste:** token errado ou ausente → 404; as 12 ferramentas aparecem. Testar local com `npx @modelcontextprotocol/inspector`. Commit.

### Task 9: Publicar e ligar no Claude *(com o Arthur)*

- [ ] **Projeto Vercel novo:** ligado ao repositório, com Root Directory `app/` e plano grátis.
  - Cadastrar as variáveis, com `CENTRAL_MCP_TOKEN` gerado por `openssl rand -hex 32`.
  - Fazer o deploy.
- [ ] **PWA:** `manifest.webmanifest` e ícones. Supabase Auth com a URL de produção. Instalar no celular.
- [x] **`.mcp.json`** na raiz: `{"mcpServers":{"central":{"type":"http","url":"${CENTRAL_MCP_URL}"}}}`.
  - O Arthur cadastra `CENTRAL_MCP_URL` nas variáveis do ambiente `central-projetos`. Ele mesmo, porque a URL tem o token.
  - Eu proponho liberar o domínio da Vercel na rede do ambiente.
- [ ] O Arthur adiciona o conector em claude.ai → Configurações → Conectores, com a mesma URL.
- [x] Atualizar o `CLAUDE.md`: o Conector passa a ser a opção 1, e o script segue como plano B.
- [x] **Agendamento diário da Vercel** (`/api/cron/manter`, 1×/dia): uma consulta leve que impede o Supabase grátis de pausar por inatividade.

### Task 10: Migrar o protótipo e aposentá-lo

- [x] **Ler** as coleções do artifact `945f3663-…` (`db_list`/`db_query`): `projetos`, `clientes`, `pessoas`, `tarefas`, `retornos`, `sugestoes`, `relatorios`.
- [ ] **Mapear:**
  - status: `fazendo` → `em_andamento`, `feito` → `concluida`; o `feitoEm` vira `concluido_em`;
  - `sugestoes` → `caixa_entrada` (status `nova`);
  - `pediu` → `pessoas`;
  - clientes `injection-a`/`b` pelo `slug`;
  - relatórios: "R$ 1.250" vira 1250.00, "48 leads" vira 48 + "leads";
  - anexos: o PDF sai do artifact (`read_asset`) e vai para o Storage; o HTML mantém a `url`.
- [ ] **Escrever** um script `scripts/migrar-prototipo.ts` idempotente, com `origem_ref = id no protótipo`. Primeiro um ensaio sem gravar; depois, de verdade.
- [x] **Conferir** as contagens por coleção e as abertas por projeto (protótipo × `scripts/central resumo`).
- [ ] **Aposentar o protótipo:**
  - aviso "aposentado: use o app" no protótipo;
  - `CLAUDE.md` e `README.md` sem a referência ao protótipo como fonte;
  - reescrever `docs/automacao-relatorios.md` para gravar via `salvar_relatorio`.

### Execução (05/12/2026)

- **Tasks 1 a 8: feitas.** Desvios em relação ao plano:
  - o login é por **e-mail e senha** (pedido do Arthur em 05/12); o código de 6 dígitos no e-mail ficou como plano B ("Esqueci a senha");
  - os tipos ficaram em `nucleo/tipos.ts` no lugar do `types.ts` gerado;
  - o app usa `nucleo/dados.ts`, a mesma camada do Conector;
  - o Conector tem **14 ferramentas**: as 12 do plano, mais `ver_metricas` (está na especificação) e `mandar_para_caixa` (sugestão só vira tarefa quando o Arthur aceita);
  - a rota é `/api/mcp/[token]`, porque o `mcp-handler` 2.x não usa `[transport]`;
  - o teste do Conector chama a rota direto, sem o inspector.
- **Task 9:**
  - feito: manifesto, ícones, `.mcp.json`, `CLAUDE.md`, agendamento diário e o projeto `central` na Vercel com as variáveis públicas;
  - falta com o Arthur: conectar o GitHub à Vercel (o repositório é privado), as duas chaves secretas, a URL no Supabase Auth, o conector no claude.ai e a `CENTRAL_MCP_URL` no ambiente.
- **Task 10:**
  - o protótipo tem só os 4 projetos, os 2 clientes e as 5 pessoas que já estão na base, e zero tarefas, retornos, sugestões e relatórios;
  - por isso não houve script de migração;
  - documentação atualizada;
  - o aviso de "aposentado" no artifact entra quando o app estiver no ar.

### Teste de aceite (Arthur, pelo celular)

1. No chat do Claude: "cria tarefa pro Cliente A da Injection: revisar orçamento, sexta" → ela aparece no app.
2. Numa conversa neste repositório (ambiente `central-projetos`): "o que tenho hoje na Legion?" → a resposta bate com a tela Hoje.
3. Concluir a tarefa no app → o Claude não a lista mais.

---

## O que mudou em relação ao plano original

1. **O código fica neste repositório**, em `app/`. Saem o `git init`, o `gh repo create central` e o caminho `C:\dev\central`.
2. **Banco e acesso do Claude foram feitos na etapa 0.** A antiga Task 2 (esquema) vira a Task 2 curta, de login e dono. O `owner_id` por linha e o `OWNER_USER_ID` saem; o usuário único fica por `config_central` + `privado.eh_dono()`.
3. **As regras de domínio vêm de `nucleo/`** (datas, nomes, validações, textos), compartilhadas com o script e o Conector. Antes, ficavam só em `app/lib/tarefas`.
4. **Status e origens do protótipo** (sem `sugerida`, com `aguardando` e `reuniao`). "Aceitar/Descartar" passa do painel da tarefa para a Caixa de entrada.
5. **Escopo ampliado** com o que o protótipo já validou: Retornos, Caixa de entrada com ditado e Relatórios com anexos PDF/HTML.
6. **Sem chat com LLM embutido:** entram os botões "Perguntar ao Claude".
7. **O Trello sai** (antiga Task 6) e vai para a etapa 2, junto com `TRELLO_*`, `CRON_SECRET` e `trello_fontes`.
8. **O Conector ganha as ferramentas da seção 6.4 da especificação** (exceto métricas): 12 em vez de 4.
9. **Acesso na nuvem:** `.mcp.json` + `CENTRAL_MCP_URL` no ambiente `central-projetos`, com o script como plano B.
10. **Chaves novas do Supabase:** a publicável e a secreta. As antigas, `anon` e `service_role`, deixam de funcionar no fim de 2026.
11. **Novas tasks:** migração do protótipo, PWA e o agendamento diário que mantém o Supabase acordado.
