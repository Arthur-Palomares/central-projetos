# Central de Projetos — instruções para o Claude

Este repositório é o "cérebro" da Central: o contexto dos 4 projetos profissionais do Arthur, as decisões tomadas e o código da Central. Toda conversa (celular ou PC, local ou nuvem) começa lendo este arquivo.

Fale sempre em **português do Brasil**, de forma direta.

## Projetos

| Projeto | Id | Tipo | Pessoas | Por onde chegam as demandas | Pasta |
|---|---|---|---|---|---|
| **IQuattro** | `iquattro` | freela grande | Flávio, Gustavo | Trello | [projetos/iquattro](projetos/iquattro/) |
| **Dominit** | `dominit` | emprego principal (TI) | Eduardo | WhatsApp; terá plataforma própria | [projetos/dominit](projetos/dominit/) |
| **Injection** | `injection` | sociedade com amigo, **vários clientes** | Marcos Brito (sócio) | a definir | [projetos/injection](projetos/injection/) |
| **Legion Elite** | `legion` | freela | Rice Davidson | WhatsApp | [projetos/legion](projetos/legion/) |

Os nomes certos são **IQuattro** e **Dominit**. A estrutura é sempre **Projeto → Cliente(s)**.

## Regras que não mudam

- **Não usar o n8n conectado ao Claude.** Ele é de terceiros (estrutura "OPEN"/"OPS TRÁFEGO"). Nada da Central depende dele. Só cogitar se o Arthur pedir.
- **Não misturar dados entre projetos.** Cliente de um projeto nunca aparece em relatório ou resposta de outro.
- **Anúncio sempre sobe pausado.** Ativar exige confirmação explícita do Arthur na conversa.
- **Nunca enviar** mensagem de WhatsApp, e-mail ou relatório para cliente sem o Arthur mandar.
- **Sem VPS paga.** Tudo na nuvem, em planos gratuitos sempre que possível.
- **Nunca gravar no repositório** senhas, tokens, chaves de API ou dados bancários.

## Documentos principais (leia nesta ordem quando o assunto for o app)

1. [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md): **fonte da verdade**. O que a Central é, a intenção do Arthur, funcionalidades, regras e critérios de sucesso.
2. [docs/ETAPAS.md](docs/ETAPAS.md): ordem de construção, status de cada etapa e testes de aceite.
3. [docs/2026-12-04-central-design.md](docs/2026-12-04-central-design.md): desenho técnico original (arquitetura, modelo de dados, formato do relatório).
4. [docs/superpowers/plans/](docs/superpowers/plans/): planos detalhados por etapa.
5. [docs/historico-construcao.md](docs/historico-construcao.md): o que já foi construído.
6. Referência visual: [prototipo/index.html](prototipo/index.html) (fluxos validados) e [docs/mockups/](docs/mockups/).

## Onde ficam os dados (tarefas, números, relatórios)

**A base da Central é o Supabase** (a partir da etapa 0). O app e o Claude leem e gravam a mesma base.

Como acessar desta conversa, em ordem de preferência:
1. **Ferramentas do Conector da Central** (servidor MCP, configurado em `.mcp.json` com a variável `CENTRAL_MCP_URL`): `resumo_do_dia`, `listar_tarefas`, `criar_tarefa` etc.
2. **Script `scripts/central`** (`npx tsx scripts/central <comando>`), que usa `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` do ambiente.
3. Se nenhum dos dois funcionar, **diga ao Arthur que está sem acesso aos dados** e qual variável ou permissão de rede falta. Nunca invente números nem tarefas.

**Enquanto o app não existir** (antes da etapa 1), as tarefas do dia a dia estão no **protótipo** (artifact privado): https://claude.ai/artifact/KKerZnqaLB93BCV9b9Xyww (slug `945f3663-2873-417a-a66e-ae05363593c2`, coleções `projetos`, `clientes`, `pessoas`, `tarefas`, `retornos`, `sugestoes`, `relatorios`). Se esta conversa tiver as ferramentas de artifact (`db_query`, `db_write`), use-as. Se não tiver, sugira o Assistente dentro do protótipo.

## Onde fica o contexto

- **Cada projeto:** `projetos/<id>/README.md` (quem é quem, como funciona, clientes) e `projetos/<id>/historico.md` (decisões e acontecimentos, mais recente em cima).
- **Formato dos relatórios automáticos:** [docs/automacao-relatorios.md](docs/automacao-relatorios.md).

## Como manter o contexto vivo

Quando o Arthur contar algo que vale para depois (decisão, combinado com cliente, cliente novo, mudança de escopo, preferência dele):

1. Registre no `historico.md` do projeto, com a data (`AAAA-MM-DD`), em uma ou duas linhas. Mais recente em cima.
2. Se mudou algo estrutural (pessoa nova, cliente novo, canal novo), atualize também o `README.md` do projeto.
3. Regra geral que vale para todos os projetos vai para este `CLAUDE.md`.
4. **Faça commit e push direto na branch `main`** com uma mensagem curta em português (ex.: `contexto(legion): Rice pediu relatório às sextas`). Não abra branch nem PR para atualização de contexto, senão a próxima conversa não vê.
5. Não registre conversa fiada nem o que já está na Central como tarefa.

Para mudanças de **código** (protótipo, app), aí sim use branch e PR, a menos que o Arthur diga outra coisa.

## Construindo o app

- Siga [docs/ETAPAS.md](docs/ETAPAS.md): uma etapa por vez, com plano escrito e aprovado pelo Arthur antes do código, testes primeiro e PR no fim.
- O código do app fica em `app/` neste repositório. Segredos só em variáveis de ambiente; `.env.example` lista os nomes.
- Ao concluir uma etapa, atualize o status em `ETAPAS.md` e registre em `docs/historico-construcao.md`.
- Explique as decisões de forma direta e peça ao Arthur só o que só ele pode fazer: logins, chaves, aprovar custo, escolher entre opções.
