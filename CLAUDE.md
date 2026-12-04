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

**A base da Central é o Supabase**, projeto `central` (ref `etzhycurdmspcjerqmoq`, região São Paulo). O app e o Claude leem e gravam a mesma base.

Como acessar desta conversa, em ordem de preferência:
1. **Ferramentas do Conector da Central** (servidor MCP, configurado em `.mcp.json` com a variável `CENTRAL_MCP_URL`): `resumo_do_dia`, `listar_tarefas`, `criar_tarefa` etc. *(chega na etapa 1)*
2. **Script `scripts/central`**: `npx tsx scripts/central <comando>`. Comandos principais:
   - `resumo`: abertas, atrasadas e de hoje **por projeto**. Use para "quantas tarefas abertas tenho por projeto?" e "o que tenho hoje?".
   - `tarefas --projeto legion` · `projeto injection` · `retornos` · `caixa` · `metricas --cliente "Cliente A"`
   - `criar-tarefa --titulo "..." --projeto legion [--cliente ...] [--prazo AAAA-MM-DD] [--pediu "Rice Davidson"]`
   - `atualizar-tarefa <id> --status feito` · `criar-retorno ...` · `resolver-retorno <id>`
   - `npx tsx scripts/central --ajuda` lista tudo. Datas em AAAA-MM-DD, fuso de São Paulo.

   Na nuvem, ele precisa da conversa no **ambiente `central-projetos`**: lá estão a variável `SUPABASE_URL`, a rede liberada para `etzhycurdmspcjerqmoq.supabase.co` e a chave secreta como **segredo de rede** (o proxy injeta no cabeçalho `apikey`; a chave nunca aparece na conversa). No PC, ele usa `SUPABASE_URL` e `SUPABASE_SECRET_KEY` (veja `.env.example`).
3. Se o script falhar, **diga ao Arthur exatamente o que falta**, pela mensagem de erro:
   - "SUPABASE_URL não definida" → a conversa não está no ambiente `central-projetos`; abrir uma nova nele.
   - "Sem acesso de rede" ou "bloqueou" → o host do Supabase não está liberado na rede do ambiente.
   - "recusou a chave (401)" → o segredo de rede está faltando ou errado; se acabou de ser salvo, esperar um minuto.

   **Nunca invente números nem tarefas.**

A base garante as regras sozinha: cliente de um projeto não entra em tarefa, retorno ou relatório de outro (o banco recusa), e o script mostra a mensagem certa. Status de tarefa: `a_fazer`, `em_andamento` (Fazendo), `aguardando`, `concluida` (Feito). Sugestões e capturas ficam na `caixa_entrada` até o Arthur aceitar.

**Até a etapa 1, o dia a dia do Arthur continua no protótipo** (artifact privado): https://claude.ai/artifact/KKerZnqaLB93BCV9b9Xyww (slug `945f3663-2873-417a-a66e-ae05363593c2`, coleções `projetos`, `clientes`, `pessoas`, `tarefas`, `retornos`, `sugestoes`, `relatorios`). Os dados migram para o Supabase uma vez só, na etapa 1. Enquanto isso, se ele perguntar das tarefas **reais** do dia, use as ferramentas de artifact (`db_query`, `db_write`) se esta conversa as tiver; se não tiver, sugira o Assistente dentro do protótipo. Deixe claro de qual base a resposta veio.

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
