# Histórico da construção

O que foi construído e decidido em cada etapa, mais recente em cima.

- 2026-12-05: **Etapa 1 (código pronto, falta publicar).** Branch `etapa-1-nucleo`.
  - **App Next.js 16 em `app/`:**
    - telas Hoje, Projeto, Retornos, Caixa (com ditado), Relatórios (anexos PDF/HTML) e Busca;
    - tema escuro padrão;
    - login por e-mail e senha (pedido do Arthur em 05/12; a senha é criada por ele no painel do Supabase, nunca no código), com código no e-mail como plano B;
    - modo demonstração (`CENTRAL_DEMO=1`) para ver as telas sem login.
  - **`nucleo/dados.ts`:** uma camada de dados só, usada pelo app e pelo Conector (mesmas regras e mensagens).
  - **Migrações no Supabase:**
    - `0003`: `classificar_item_caixa`, que vira tarefa/retorno ou descarta numa transação;
    - `0004`: o bucket `relatorios` aceita só PDF de até 20 MB.
  - **Conector MCP** em `/api/mcp/<token>`, com 14 ferramentas:
    - as 12 do plano;
    - `ver_metricas`, que está na especificação;
    - `mandar_para_caixa`, para sugestões que só viram tarefa quando o Arthur aceita.
  - **Token do Conector:** comparado em tempo constante; 404 se estiver errado.
  - **Publicação:**
    - `vercel.json` na região `gru1`;
    - agendamento diário `/api/cron/manter`, para o Supabase grátis não pausar;
    - manifesto e ícones para instalar no celular;
    - `.mcp.json` com `${CENTRAL_MCP_URL}`.
  - **Projeto `central` na Vercel:**
    - variáveis públicas e `CRON_SECRET` cadastradas;
    - proteção só nas prévias;
    - o GitHub ainda precisa ser conectado pelo Arthur.
  - **Protótipo × base:** 4 projetos, 2 clientes e 5 pessoas iguais; zero tarefas, retornos, sugestões e relatórios. Nada a migrar.
  - **Testes:** 90 no núcleo, 23 no app e fluxos no navegador (criar, concluir, triar a caixa, retornos, relatórios).

- 2026-12-04: **Etapa 0 (em andamento).**
  - Projeto Open CRM pausado para liberar a vaga grátis do Supabase.
  - Projeto `central` criado em `sa-east-1` (ref `etzhycurdmspcjerqmoq`, US$ 0).
  - Esquema com RLS (`supabase/migrations/0001_fundacao.sql`) e seed com os 4 projetos, 2 clientes da Injection e 5 pessoas.
  - Verificações do banco em `supabase/testes/` passando.
  - `nucleo/` (regras compartilhadas) e `scripts/central.ts` (plano B de acesso), com 53 testes.
  - Decisões:
    - status do protótipo (`a_fazer`, `em_andamento`, `aguardando`, `concluida`), com as sugestões na `caixa_entrada`;
    - chaves novas do Supabase, com a chave secreta como segredo de rede do ambiente `central-projetos`;
    - migração do protótipo só na etapa 1.
  - Plano da etapa 1 revisado.
  - 2026-12-05: o ambiente `central-projetos` foi criado e o Claude leu e gravou na base pela nuvem: criou uma tarefa de teste, conferiu no Supabase, concluiu e apagou.
    - Correção 1: sem chave local, o script não manda mais o cabeçalho `apikey`, porque o proxy não sobrescreve um que já exista.
    - Correção 2: na nuvem, o script se relança com `NODE_USE_ENV_PROXY=1`, para o `fetch` do Node passar pelo proxy que injeta a chave.
    - A migração `0002` foi refeita sem DROP. Avisos de segurança do Supabase: zero.

- 2026-12-04: Protótipo validado como artifact, com tarefas, retornos, caixa de entrada, relatórios com anexos e Assistente via Claude. Repositório criado. Especificação e etapas escritas.
