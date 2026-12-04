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

## Onde fica cada coisa

- **Contexto e histórico de cada projeto:** `projetos/<id>/README.md` (quem é quem, como funciona, clientes) e `projetos/<id>/historico.md` (decisões e acontecimentos, mais recente em cima).
- **Tarefas, retornos e relatórios do dia a dia:** na **Central** (artifact privado), não aqui.
  - Link: https://claude.ai/artifact/KKerZnqaLB93BCV9b9Xyww
  - Slug: `945f3663-2873-417a-a66e-ae05363593c2`
  - Coleções do banco: `projetos`, `clientes`, `pessoas`, `tarefas`, `retornos`, `sugestoes`, `relatorios`.
  - Se esta conversa tiver as ferramentas de artifact (`db_query`, `db_write`…), use-as para ler e gravar. Se não tiver, diga isso ao Arthur e sugira o Assistente dentro da Central.
- **Formato dos relatórios automáticos:** [docs/automacao-relatorios.md](docs/automacao-relatorios.md).
- **Desenho completo da Central:** [docs/2026-12-04-central-design.md](docs/2026-12-04-central-design.md).
- **Plano da etapa 1 (app Next.js):** [docs/superpowers/plans/](docs/superpowers/plans/).
- **Protótipo da Central (fonte do artifact):** [prototipo/index.html](prototipo/index.html).

## Como manter o contexto vivo

Quando o Arthur contar algo que vale para depois (decisão, combinado com cliente, cliente novo, mudança de escopo, preferência dele):

1. Registre no `historico.md` do projeto, com a data (`AAAA-MM-DD`), em uma ou duas linhas. Mais recente em cima.
2. Se mudou algo estrutural (pessoa nova, cliente novo, canal novo), atualize também o `README.md` do projeto.
3. Regra geral que vale para todos os projetos vai para este `CLAUDE.md`.
4. **Faça commit e push direto na branch `main`** com uma mensagem curta em português (ex.: `contexto(legion): Rice pediu relatório às sextas`). Não abra branch nem PR para atualização de contexto, senão a próxima conversa não vê.
5. Não registre conversa fiada nem o que já está na Central como tarefa.

Para mudanças de **código** (protótipo, app), aí sim use branch e PR, a menos que o Arthur diga outra coisa.
