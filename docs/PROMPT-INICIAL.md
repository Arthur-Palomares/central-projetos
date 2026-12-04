# Prompt para começar a construção

Cole numa **conversa nova do Claude Code na nuvem**, com o repositório `Arthur-Palomares/central-projetos`.

---

Vamos começar a construir a Central de Projetos.

Antes de tudo, leia nesta ordem: `CLAUDE.md`, `docs/ESPECIFICACAO.md`, `docs/ETAPAS.md`, `docs/2026-12-04-central-design.md` e o plano `docs/superpowers/plans/2026-12-04-etapa-1-nucleo.md`. Dê uma olhada também no protótipo `prototipo/index.html`, que tem os fluxos que eu já validei no dia a dia.

O que mais importa para mim: eu vou usar o app todo dia para **organizar demandas e analisar resultados**, e vou usar você, o Claude, para **executar as tarefas** a partir do que eu vejo no app. Por isso o app e você precisam estar ligados à **mesma base de dados**, e você precisa conseguir ler e gravar nela **inclusive numa conversa como esta, pelo celular**.

Comece pela **Etapa 0 (Fundação e conexão)** do `docs/ETAPAS.md`:

1. Me diga, em poucas linhas, o que entendeu do projeto e da etapa 0, e o que vai precisar de mim (contas, chaves, aprovações). Se algo na especificação estiver em conflito ou faltando, pergunte antes.
2. Escreva o plano detalhado da etapa 0 em `docs/superpowers/plans/` (testes primeiro, passos pequenos). Inclua a revisão do plano da etapa 1 pedida em "Ajustes ao plano da etapa 1".
3. Me mostre o plano e espere meu ok antes de criar qualquer coisa (projeto no Supabase, chaves etc.).
4. Depois do ok, implemente numa branch `etapa-0-fundacao` e abra um PR. Me guie, passo a passo, no que só eu posso fazer, como configurar as variáveis de ambiente e o acesso de rede do ambiente de nuvem.

A etapa 0 só está pronta quando, numa conversa nova na nuvem aberta pelo meu celular, você responder "quantas tarefas abertas tenho por projeto?" lendo a base de verdade.
