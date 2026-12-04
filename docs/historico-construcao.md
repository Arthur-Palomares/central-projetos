# Histórico da construção

O que foi construído e decidido em cada etapa, mais recente em cima.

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

- 2026-12-04: Protótipo validado como artifact, com tarefas, retornos, caixa de entrada, relatórios com anexos e Assistente via Claude. Repositório criado. Especificação e etapas escritas.
