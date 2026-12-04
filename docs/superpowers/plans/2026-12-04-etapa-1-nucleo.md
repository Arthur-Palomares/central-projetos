# Central — Etapa 1 (Núcleo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Primeira versão da Central. Um app (PC + celular) com projetos, clientes e tarefas no estilo Notion; tarefas da IQuattro puxadas do Trello; e um conector MCP para o Claude listar, criar e atualizar tarefas pelo celular.

**Architecture:** Next.js (App Router) na Vercel lê e grava num projeto Supabase só do usuário. A lógica de domínio fica em funções puras testadas (`lib/`). Telas, rota de sincronização do Trello e servidor MCP são camadas finas por cima de um repositório de tarefas (`TarefasRepo`). A sincronização roda num cron diário da Vercel e num botão "Sincronizar agora".

**Tech Stack:** Next.js 15 + TypeScript + Tailwind CSS 4 · Supabase (Postgres, Auth, `@supabase/ssr`, `@supabase/supabase-js`) · `zod` · `mcp-handler` + `@modelcontextprotocol/sdk` · Vitest + Testing Library · Lucide (ícones SVG) · Vercel (hospedagem + cron).

**Spec:** `docs/2026-12-04-central-design.md` (desenho aprovado) e `design-system/` + modelo visual `telas-v3-notion.html` (copiado para `docs/mockups/` na Task 1).

## Global Constraints

- **Não usar o n8n** conectado ao Claude (é de terceiros). Nada depende dele.
- Tudo em contas do usuário: repositório GitHub **privado**, projeto Supabase **novo**, projeto Vercel **novo**. Plano grátis em todos.
- **Fuso:** "hoje", "atrasada" e prazos calculados em `America/Sao_Paulo`.
- **Usuário único:** toda tabela tem `owner_id uuid default auth.uid()` e RLS `owner_id = auth.uid()`. O servidor MCP e o cron usam a service role, sempre filtrando por `OWNER_USER_ID`.
- **Trello é só leitura.** A Central nunca escreve no Trello.
- **Projetos fixos:** IQuattro `#EA580C`, Dominit `#16A34A`, Injection `#7C3AED`, Legion Elite `#0891B2`. Estrutura Projeto → Cliente(s); todo projeto tem ao menos 1 cliente.
- **Design system:** estilo "Data-Dense Dashboard"; fontes Fira Sans (texto) e Fira Code (números); principal `#1E40AF` (claro) / `#3B82F6` (escuro); destaque âmbar `#D97706` / `#F59E0B`; **escuro como padrão**, com alternância claro/escuro. Ícones SVG (Lucide), nunca emoji. Toque mínimo de 44 px. Tabelas viram cartões abaixo de 768 px. Sem rolagem horizontal em 375 px.
- **Interface em português (pt-BR).** Datas `dd/MM`, dia da semana abreviado ("sex 05"), moeda `R$`.
- **Cron:** o plano grátis da Vercel permite 1 execução por dia; o horário é `0 10 * * *` (07:00 em Brasília).
- **Conector MCP na v1:** autenticação por **token secreto longo no caminho da URL** (`/api/mcp/<CENTRAL_MCP_TOKEN>/mcp`). *Decisão de Claude: simplificação temporária em relação ao OAuth do desenho, que fica para uma tarefa futura. O token nunca vai para o código nem para os logs.*
- **Repositório fora do OneDrive:** `C:\dev\central`. *Decisão de Claude: `node_modules` dentro do OneDrive trava a sincronização.*

## Review Focus

1. **Virada do dia e fuso:** uma tarefa com prazo `2026-12-05` vista às 23:30 de 04/12 em Brasília deve aparecer como "amanhã", não "hoje". O teste fica em `prazo.test.ts` (Task 3).
2. **Sincronizar duas vezes:** rodar o Trello duas vezes seguidas não pode duplicar tarefa (upsert por `origem='trello'` + `origem_ref=card.id`). Teste em `sync.test.ts` (Task 6).
3. **Card sem data, sem membro ou arquivado:** sem data vira `prazo=null`; arquivado (`closed=true`) vira `status='concluida'`; card de outra pessoa (com `somente_meus=true`) é ignorado. Teste em `mapear.test.ts` (Task 6).
4. **Cliente de outro projeto:** criar tarefa com um `cliente_id` que não pertence ao `projeto_id` deve falhar com mensagem clara, tanto no app quanto no MCP. Teste em `tarefas-schema.test.ts` (Task 3) e na constraint do banco (Task 2).
5. **Token do MCP errado ou ausente:** a rota responde 404 (não 401, para não revelar que existe) e não executa nenhuma ferramenta. Teste em `mcp-route.test.ts` (Task 7).

---

### Task 1: Repositório, base do projeto e design tokens

**Files:**
- Create: `C:\dev\central\` (Next.js app), `.gitignore`, `.env.example`, `vitest.config.ts`, `app/globals.css`, `app/layout.tsx`, `lib/utils.ts`, `lib/utils.test.ts`
- Move into repo: `docs/2026-12-04-central-design.md`, `docs/superpowers/plans/*`, `.claude/skills/ui-ux-pro-max/`, mockup → `docs/mockups/telas-v3-notion.html`

**Interfaces:**
- Produces: `cn(...classes: (string | false | null | undefined)[]): string` em `lib/utils.ts`. CSS variables em `globals.css`: `--bg --side --card --hover --fg --fg2 --mut --line --pri --pri-bg --acc --acc-bg --ok --ok-bg --bad --bad-bg`, com o escuro em `:root` e o claro em `[data-theme="light"]`, valores copiados de `docs/mockups/telas-v3-notion.html` (`.nz` / `.nz.light`). Classes utilitárias Tailwind `font-sans` = Fira Sans e `font-mono` = Fira Code (via `next/font/google`).

- [ ] **Step 1:** `npx create-next-app@latest C:\dev\central --ts --tailwind --app --eslint --src-dir=false --import-alias "@/*"`, depois `npm i @supabase/supabase-js @supabase/ssr zod lucide-react date-fns date-fns-tz mcp-handler @modelcontextprotocol/sdk` e `npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom`.
- [ ] **Step 2:** Copiar os arquivos listados em "Move into repo". `.gitignore` inclui `.env*` (exceto `.env.example`), `.superpowers/` e `design-system/*/preview.html`.
- [ ] **Step 3: Teste que falha** `lib/utils.test.ts`:
```ts
it('cn junta e ignora falsy', () => {
  expect(cn('a', false, null, 'b', undefined)).toBe('a b')
})
```
Run: `npx vitest run lib/utils.test.ts` → FAIL ("cn is not defined").
- [ ] **Step 4:** Implementar `cn` e escrever os tokens em `globals.css`. `layout.tsx` com `lang="pt-BR"`, fontes Fira e `data-theme` lido de cookie `tema` (padrão escuro).
- [ ] **Step 5:** `npx vitest run` → PASS; `npm run build` → sucesso.
- [ ] **Step 6:** `.env.example` com `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_USER_ID`, `TRELLO_KEY`, `TRELLO_TOKEN`, `TRELLO_MEMBER_ID`, `CRON_SECRET`, `CENTRAL_MCP_TOKEN`.
- [ ] **Step 7:** `git init`, commit `chore: base do projeto Central`. Criar repositório **privado** `central` no GitHub do usuário (`gh repo create central --private --source . --push`; se o `gh` não estiver logado, pedir ao usuário para criar e informar a URL).

---

### Task 2: Banco no Supabase (esquema, RLS e dados iniciais)

**Files:**
- Create: `supabase/migrations/0001_nucleo.sql`, `supabase/seed.sql`, `lib/db/types.ts`

**Interfaces:**
- Produces (tabelas):
  - `projetos(id uuid pk, owner_id, slug text unique, nome text, cor text, descricao text, ordem int)`
  - `clientes(id uuid pk, owner_id, projeto_id fk, nome text, ativo bool default true)`; `unique(id, projeto_id)`
  - `pessoas(id uuid pk, owner_id, nome text, projeto_id fk null, whatsapp text null)`
  - `tarefas(id uuid pk, owner_id, titulo text not null, descricao text, projeto_id fk not null, cliente_id uuid null, status text check in ('a_fazer','em_andamento','concluida','sugerida') default 'a_fazer', prazo date null, origem text check in ('manual','trello','whatsapp','audio','claude') default 'manual', origem_ref text null, origem_url text null, pediu_id fk pessoas null, criado_em timestamptz default now(), atualizado_em timestamptz, concluido_em timestamptz)`. FK composta `(cliente_id, projeto_id) → clientes(id, projeto_id)` (garante cliente do mesmo projeto). `unique(owner_id, origem, origem_ref)`.
  - `trello_fontes(id uuid pk, owner_id, board_id text, list_ids text[], projeto_id fk, cliente_id null, somente_meus bool default true)`
  - `sincronizacoes(id uuid pk, owner_id, fonte text, inicio timestamptz, fim timestamptz, criadas int, atualizadas int, erro text null)`
- Produces: tipos TS gerados em `lib/db/types.ts` (`Database`), via `generate_typescript_types` do Supabase.

- [ ] **Step 1:** Criar o projeto Supabase **novo** chamado `central` na organização do usuário (Supabase MCP: `get_cost` → mostrar ao usuário → `confirm_cost` → `create_project`, região `sa-east-1`). Se houver custo diferente de zero, parar e perguntar.
- [ ] **Step 2:** Escrever `0001_nucleo.sql` com as tabelas acima, `enable row level security` em todas e uma policy `dono` (`for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())`). Trigger `atualizado_em = now()` em `tarefas`.
- [ ] **Step 3:** `seed.sql` (rodado depois que o usuário criar o login na Task 4, com `:owner`): os 4 projetos com cores e ordem; 1 cliente padrão por projeto com o mesmo nome do projeto; para a Injection, "Cliente A" e "Cliente B" como provisórios (o usuário renomeia); pessoas Flávio, Gustavo (IQuattro), Eduardo (Dominit), Marcos Brito (Injection), Rice Davidson (Legion Elite).
- [ ] **Step 4:** Aplicar com `apply_migration`. Verificar com `execute_sql`:
  - inserir tarefa com `cliente_id` de outro projeto → erro de FK.
  - `set role anon; select count(*) from tarefas;` → 0.
  - inserir duas tarefas com o mesmo `('trello', 'abc')` e o mesmo dono → erro de unique.
- [ ] **Step 5:** Gerar `lib/db/types.ts`. Rodar `get_advisors` (security) → nenhum aviso de RLS. Commit `feat(db): esquema do núcleo com RLS`.

---

### Task 3: Domínio de tarefas (regras puras)

**Files:**
- Create: `lib/tarefas/prazo.ts`, `lib/tarefas/prazo.test.ts`, `lib/tarefas/agrupar.ts`, `lib/tarefas/agrupar.test.ts`, `lib/tarefas/schema.ts`, `lib/tarefas/tarefas-schema.test.ts`, `lib/tarefas/tipos.ts`

**Interfaces:**
- Produces:
  - `type StatusTarefa = 'a_fazer'|'em_andamento'|'concluida'|'sugerida'`; `type OrigemTarefa = 'manual'|'trello'|'whatsapp'|'audio'|'claude'`
  - `type Tarefa = { id; titulo; descricao: string|null; projetoId; clienteId: string|null; status: StatusTarefa; prazo: string|null /* YYYY-MM-DD */; origem: OrigemTarefa; origemRef: string|null; origemUrl: string|null; pediuNome: string|null; criadoEm: string; concluidoEm: string|null }`
  - `hojeSP(agora?: Date): string` → `YYYY-MM-DD` em America/Sao_Paulo
  - `rotuloPrazo(prazo: string|null, hoje: string): { texto: string; tom: 'normal'|'hoje'|'atrasada' }`
  - `estaAtrasada(t: Tarefa, hoje: string): boolean`
  - `agruparPorCliente(ts: Tarefa[], clientes: {id: string; nome: string}[]): { clienteId: string|null; nome: string; tarefas: Tarefa[] }[]`
  - `ordenarTarefas(ts: Tarefa[]): Tarefa[]`: atrasadas primeiro, depois prazo crescente, sem prazo no fim, concluídas por último.
  - `kpisHoje(ts: Tarefa[], hoje: string): { abertas: number; vencemHoje: number; atrasadas: number; concluidasSemana: number; sugeridas: number }` (a semana começa na segunda-feira)
  - `novaTarefaSchema` e `atualizarTarefaSchema` (zod): `titulo` 1–200 caracteres sem espaços nas pontas; `prazo` `YYYY-MM-DD` opcional; `status` enum; `projetoId` uuid obrigatório; `clienteId` uuid opcional.

- [ ] **Step 1: Testes que falham** `prazo.test.ts`:
```ts
expect(hojeSP(new Date('2026-12-05T02:30:00Z'))).toBe('2026-12-04') // 23:30 em SP
expect(rotuloPrazo('2026-12-04', '2026-12-04')).toEqual({ texto: 'hoje', tom: 'hoje' })
expect(rotuloPrazo('2026-12-05', '2026-12-04')).toEqual({ texto: 'amanhã', tom: 'normal' })
expect(rotuloPrazo('2026-12-03', '2026-12-04')).toEqual({ texto: 'ontem', tom: 'atrasada' })
expect(rotuloPrazo('2026-12-01', '2026-12-04')).toEqual({ texto: 'seg 01', tom: 'atrasada' })
expect(rotuloPrazo('2026-12-09', '2026-12-04')).toEqual({ texto: 'ter 09', tom: 'normal' })
expect(rotuloPrazo(null, '2026-12-04')).toEqual({ texto: '—', tom: 'normal' })
```
`agrupar.test.ts`: o grupo `null` se chama "Sem cliente" e vem por último; `ordenarTarefas` com [sem prazo, concluída de ontem, amanhã, atrasada] → [atrasada, amanhã, sem prazo, concluída]; `kpisHoje` com hoje = qui 04/12 conta como `concluidasSemana` uma concluída na segunda 01/12 e não conta uma de domingo 30/11.
`tarefas-schema.test.ts`: `titulo: '  '` → erro "Título obrigatório"; `prazo: '05/12/2026'` → erro; um objeto válido passa e devolve `titulo` sem espaços nas pontas.
- [ ] **Step 2:** `npx vitest run lib/tarefas` → FAIL.
- [ ] **Step 3:** Implementar com `date-fns` + `date-fns-tz` (`formatInTimeZone`, locale `ptBR`).
- [ ] **Step 4:** `npx vitest run lib/tarefas` → PASS. Commit `feat(tarefas): regras de prazo, agrupamento e validação`.

---

### Task 4: Login, repositório de dados e casca do app

**Files:**
- Create: `lib/supabase/server.ts`, `lib/supabase/browser.ts`, `lib/supabase/admin.ts`, `middleware.ts`, `lib/db/tarefas-repo.ts`, `lib/db/tarefas-repo.test.ts`, `app/login/page.tsx`, `app/auth/callback/route.ts`, `app/(app)/layout.tsx`, `components/shell/Sidebar.tsx`, `components/shell/BottomNav.tsx`, `components/shell/ThemeToggle.tsx`

**Interfaces:**
- Consumes: `Tarefa`, `novaTarefaSchema`, `atualizarTarefaSchema` (Task 3); tabelas (Task 2).
- Produces:
  - `interface TarefasRepo { listar(f?: { projetoId?: string; status?: StatusTarefa[] }): Promise<Tarefa[]>; criar(i: NovaTarefa): Promise<Tarefa>; atualizar(id: string, p: AtualizarTarefa): Promise<Tarefa>; upsertPorOrigem(i: NovaTarefa & { origem: OrigemTarefa; origemRef: string }): Promise<'criada'|'atualizada'|'igual'>; listarProjetos(): Promise<Projeto[]>; listarClientes(projetoId?: string): Promise<Cliente[]> }`
  - `criarTarefasRepo(db: SupabaseClient<Database>, ownerId: string): TarefasRepo` em `lib/db/tarefas-repo.ts`. Mapeia snake_case → camelCase. `atualizar` com `status='concluida'` preenche `concluido_em`; sair de concluída limpa.
  - `type Projeto = { id; slug; nome; cor; descricao: string|null }`, `type Cliente = { id; projetoId; nome }`
  - `supabaseServer()`, `supabaseBrowser()`, `supabaseAdmin()` (service role, **só em código de servidor**).

- [ ] **Step 1: Teste que falha** `tarefas-repo.test.ts` com um cliente Supabase falso (objeto que grava as chamadas): `upsertPorOrigem` com o mesmo título e prazo de uma linha existente → `'igual'` e nenhum update emitido; `atualizar(id, { status: 'concluida' })` envia `concluido_em` não nulo.
- [ ] **Step 2:** Implementar o repo. Run → PASS.
- [ ] **Step 3:** Login por **link mágico no e-mail** (Supabase Auth). O `middleware.ts` redireciona para `/login` sem sessão. Desligar novos cadastros no painel do Supabase depois que o usuário criar a conta dele; aí rodar `seed.sql` com o `id` dele e gravar esse id em `OWNER_USER_ID`.
- [ ] **Step 4:** Casca seguindo `docs/mockups/telas-v3-notion.html`:
  - **Desktop (≥768 px):** barra lateral com busca (visual), Hoje, Caixa de entrada, Retornos pendentes, Campanhas, Relatórios, projetos com clientes aninhados e cor/sigla.
  - **Celular:** `BottomNav` com Hoje · Projetos · Retornos · Campanhas.
  - **Telas ainda não construídas** (Caixa de entrada, Retornos, Campanhas, Relatórios): página vazia "Chega na etapa N", com N tirado da seção 9 do desenho.
  - `ThemeToggle` grava o cookie `tema`.
- [ ] **Step 5:** Verificar no navegador (preview), em 1280 px e 375 px: login → app; sem rolagem horizontal; alternância de tema funciona. Commit `feat: login, repositório e casca do app`.

---

### Task 5: Telas Hoje e Projeto (lista estilo Notion + painel)

**Files:**
- Create: `app/(app)/page.tsx` (Hoje), `app/(app)/p/[slug]/page.tsx`, `app/(app)/actions.ts`, `components/tarefas/ListaTarefas.tsx`, `components/tarefas/LinhaTarefa.tsx`, `components/tarefas/PainelTarefa.tsx`, `components/tarefas/NovaTarefa.tsx`, `components/kpi/Kpi.tsx`, `components/kpi/BarrasHorizontais.tsx`, `components/tarefas/PainelTarefa.test.tsx`

**Interfaces:**
- Consumes: `TarefasRepo` (Task 4), `kpisHoje`, `rotuloPrazo`, `agruparPorCliente`, `ordenarTarefas` (Task 3).
- Produces (server actions em `actions.ts`): `criarTarefaAction(form: FormData)`, `atualizarTarefaAction(id: string, patch: AtualizarTarefa)`, `concluirTarefaAction(id: string)`, todos com `revalidatePath`.

- [ ] **Step 1: Teste que falha** `PainelTarefa.test.tsx`: renderiza uma tarefa de origem `trello` com `origemUrl` e mostra o link "Abrir no Trello"; clicar em "Marcar como feita" chama `onConcluir(id)`; para uma tarefa `sugerida`, mostra os botões "Aceitar" e "Descartar" em vez de "Marcar como feita".
- [ ] **Step 2:** Implementar os componentes. Run → PASS.
- [ ] **Step 3: Hoje:**
  - **KPIs:** Abertas, Vencem hoje, Concluídas na semana, Sugeridas.
  - **Lista:** atrasadas + hoje + próximos 7 dias, todos os projetos.
  - **Filtro** por projeto em chips.
  - **Gráfico de barras** "Carga por projeto" com as abertas por projeto, na cor do projeto, mostrando o número ao lado (não depender só da cor).
- [ ] **Step 4: Página do projeto `/p/[slug]`:**
  - **Topo:** capa em gradiente da cor do projeto, ícone com a sigla, título, descrição e "última sincronização" (de `sincronizacoes`).
  - **KPIs:** Abertas, Atrasadas e, como placeholder, Retornos e Invest. 7d com "—" e o texto "etapa 2/3".
  - **Visões:** abas Lista (funciona) · Quadro · Calendário · Campanhas ("em breve").
  - **Lista:** agrupada por cliente, com linha = checkbox, título, status, origem + quem pediu, prazo.
  - **Painel da tarefa:** clicar na linha abre `PainelTarefa` à direita no desktop e como folha de baixo no celular. Dá pra editar status, prazo, cliente e título.
  - **Nova tarefa:** botão **Nova** abre `NovaTarefa`, com projeto pré-preenchido e cliente filtrado pelo projeto.
- [ ] **Step 5:** Verificar no preview, em 1280 px e 375 px:
  - criar, editar e concluir uma tarefa; o KPI atualiza;
  - uma tarefa com prazo de ontem aparece em vermelho como "ontem";
  - não há rolagem horizontal.
  Tirar screenshot. Commit `feat: telas Hoje e Projeto`.

---

### Task 6: Sincronização do Trello (IQuattro)

**Files:**
- Create: `lib/trello/cliente.ts`, `lib/trello/mapear.ts`, `lib/trello/mapear.test.ts`, `lib/trello/sync.ts`, `lib/trello/sync.test.ts`, `app/api/cron/trello/route.ts`, `vercel.json`, `components/SincronizarAgora.tsx`

**Interfaces:**
- Consumes: `TarefasRepo.upsertPorOrigem` (Task 4); tabela `trello_fontes`, `sincronizacoes`.
- Produces:
  - `type CardTrello = { id: string; name: string; desc: string; due: string|null; closed: boolean; idMembers: string[]; idList: string; url: string }`
  - `buscarCards(fonte: { boardId: string; listIds: string[] }, cred: { key: string; token: string }): Promise<CardTrello[]>`: `GET https://api.trello.com/1/lists/{id}/cards?filter=all&fields=name,desc,due,closed,idMembers,idList,url` para cada lista.
  - `mapearCard(card: CardTrello, fonte: TrelloFonte, membroId: string): NovaTarefa & { origem: 'trello'; origemRef: string } | null`: `null` quando `somente_meus` e o membro não está em `idMembers`. `due` vira data em SP; `closed` vira `status: 'concluida'`; `origemUrl = card.url`; `descricao = desc` (até 2.000 caracteres).
  - `sincronizarTrello(repo: TarefasRepo, fontes: TrelloFonte[], buscar: typeof buscarCards, membroId: string): Promise<{ criadas: number; atualizadas: number; ignoradas: number }>`

- [ ] **Step 1: Testes que falham** `mapear.test.ts`:
  - `due: '2026-12-05T02:00:00.000Z'` → `prazo: '2026-12-04'`;
  - `due: null` → `prazo: null`;
  - `closed: true` → `status: 'concluida'`;
  - um card sem o membro, com `somente_meus=true`, → `null`; com `somente_meus=false` → tarefa.

  `sync.test.ts`, com o repo em memória e `buscar` falso: duas execuções seguidas com os mesmos cards → a 1ª dá `{ criadas: 2 }` e a 2ª dá `{ criadas: 0, atualizadas: 0 }`.
- [ ] **Step 2:** Implementar. Run → PASS.
- [ ] **Step 3:** `route.ts` (GET):
  - exige `Authorization: Bearer ${CRON_SECRET}`, senão 401;
  - usa `supabaseAdmin()` + `OWNER_USER_ID`;
  - grava uma linha em `sincronizacoes`, inclusive o `erro` se falhar.

  `vercel.json`: `{"crons":[{"path":"/api/cron/trello","schedule":"0 10 * * *"}]}`. O botão `SincronizarAgora` na página da IQuattro chama uma server action que roda a mesma função.
- [ ] **Step 4:** Com o usuário, cadastrar em `trello_fontes` os quadros e listas da IQuattro (ele indica quais) e pegar `TRELLO_MEMBER_ID` (`GET /1/members/me`). Rodar "Sincronizar agora" e conferir que os cards aparecem com o link "Abrir no Trello". Rodar de novo e conferir que não duplicou. Commit `feat: sincronização do Trello`.

---

### Task 7: Conector MCP da Central para o Claude

**Files:**
- Create: `lib/mcp/ferramentas.ts`, `lib/mcp/ferramentas.test.ts`, `app/api/mcp/[token]/[transport]/route.ts`, `app/api/mcp/mcp-route.test.ts`

**Interfaces:**
- Consumes: `TarefasRepo` (Task 4), `kpisHoje`, `rotuloPrazo`, `hojeSP` (Task 3).
- Produces: `criarFerramentas(repo: TarefasRepo, agora: () => Date)` devolvendo handlers puros:
  - `listar_tarefas({ projeto?: string /* slug ou nome */, status?: StatusTarefa[], ate?: string /* YYYY-MM-DD */ }) → texto` em linhas `- [status] título · projeto › cliente · prazo (id: …)`
  - `criar_tarefa({ titulo, projeto, cliente?, prazo?, descricao? }) → texto` com `origem: 'claude'`. Projeto e cliente são achados por nome, sem diferenciar maiúsculas e sem acento. Se o nome for ambíguo ou não existir, devolve um erro listando as opções válidas.
  - `atualizar_tarefa({ id, status?, prazo?, titulo? }) → texto`
  - `resumo_do_dia({}) → texto`: KPIs de hoje + as tarefas atrasadas e de hoje, agrupadas por projeto.
- Rota: `createMcpHandler` (do `mcp-handler`) registra as 4 ferramentas com schemas zod e descrições em português. O handler compara `params.token` com `CENTRAL_MCP_TOKEN` em tempo constante (`crypto.timingSafeEqual`) e, se não bater, responde **404**.

- [ ] **Step 1: Testes que falham** `ferramentas.test.ts`, com o repo em memória:
  - `criar_tarefa({ titulo: 'X', projeto: 'injecao' })` → erro contendo "Injection" (sugestão por semelhança);
  - `criar_tarefa({ titulo: 'X', projeto: 'injection', cliente: 'cliente a' })` → cria com o cliente certo;
  - `criar_tarefa` com um cliente da Legion dentro da Injection → erro "Cliente não pertence ao projeto";
  - `resumo_do_dia` em 04/12 contém "Atrasadas: 1" quando existe uma tarefa com prazo 03/12.

  `mcp-route.test.ts`: token errado → 404; sem token → 404.
- [ ] **Step 2:** Implementar. Run → PASS.
- [ ] **Step 3:** Rodar local (`npm run dev`) e testar com `npx @modelcontextprotocol/inspector`, apontando para `http://localhost:3000/api/mcp/<token>/mcp`: as 4 ferramentas aparecem e `resumo_do_dia` responde. Commit `feat: conector MCP da Central`.

---

### Task 8: Publicar e ligar no Claude (com o usuário)

**Files:**
- Modify: `README.md` (como rodar, variáveis, como adicionar o conector)

- [ ] **Step 1:** Criar o projeto na Vercel ligado ao repositório GitHub `central` (pelo painel, ou pela CLI `vercel link` + `vercel env add` se ela estiver logada). Cadastrar todas as variáveis do `.env.example`, com `CRON_SECRET` e `CENTRAL_MCP_TOKEN` gerados com `openssl rand -hex 32`. Deploy de produção.
- [ ] **Step 2:** No Supabase Auth, colocar a URL de produção em Site URL e Redirect URLs. Login pelo celular → instalar como app ("Adicionar à tela inicial"); o app precisa de `manifest.webmanifest` + ícones (incluir aqui).
- [ ] **Step 3:** O usuário adiciona o conector em claude.ai → Configurações → Conectores → "Adicionar conector personalizado", com a URL `https://<dominio>/api/mcp/<CENTRAL_MCP_TOKEN>/mcp`. Teste no app do Claude no celular: "o que eu tenho pra hoje?" chama `resumo_do_dia`, e "cria uma tarefa pro Cliente A da Injection: revisar orçamento, sexta" aparece no app.
- [ ] **Step 4:** Conferir que o cron aparece em Vercel → Settings → Cron Jobs. Rodá-lo uma vez manualmente e ver a linha nova em `sincronizacoes`. Commit `docs: README de operação`.
