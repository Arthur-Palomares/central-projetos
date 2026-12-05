# Central de Projetos: especificação do produto

*Versão 1.0 · 04/12/2026 · documento-mestre*

Este documento é a **fonte da verdade** sobre o que a Central é e para que serve. Onde ele discordar de [2026-12-04-central-design.md](2026-12-04-central-design.md) (o desenho técnico original) ou do plano em [superpowers/plans/](superpowers/plans/), **vale este aqui**. Os outros continuam valendo para os detalhes que este não cobre.

---

## 1. A intenção, nas palavras do Arthur

> "Vou usar o aplicativo para **analisar e organizar demandas** e **analisar resultados**. Vou usar o **Claude para realizar as tarefas** mediante os resultados que eu vejo dentro do aplicativo. É por isso que os dois precisam estar **muito conectados**."

> "O Claude precisa ter **acesso à base de dados** da Central, inclusive na conversa dentro do repositório, para eu conversar **no celular** e ter o contexto dos números, das tarefas e do projeto específico."

> "No final, vou usar ele **todos os dias, constantemente**."

## 2. O problema

O Arthur toca quatro frentes profissionais ao mesmo tempo, e as demandas chegam espalhadas:

| Projeto | Id | Tipo | Pessoas | De onde vêm as demandas |
|---|---|---|---|---|
| **IQuattro** | `iquattro` | freela grande | Flávio, Gustavo | Trello |
| **Dominit** | `dominit` | emprego principal (TI) | Eduardo | WhatsApp (terá plataforma própria) |
| **Injection** | `injection` | sociedade, **vários clientes** | Marcos Brito (sócio) | a definir |
| **Legion Elite** | `legion` | freela | Rice Davidson | WhatsApp |

Hoje ele caça demanda no Trello, no WhatsApp pessoal e em reuniões, monta relatório semanal à mão para cada cliente e não tem uma visão única de "o que está pegando" e "como estão os números".

## 3. O que a Central é

**Um sistema com duas faces sobre a mesma base de dados:**

```
                    ┌─────────────────────────────┐
                    │   BASE DA CENTRAL (Supabase) │
                    │ projetos · clientes · pessoas│
                    │ tarefas · retornos · caixa   │
                    │ relatórios · métricas · ...  │
                    └──────┬───────────────┬──────┘
                           │               │
              ┌────────────▼───┐   ┌───────▼──────────────────────┐
              │  APP (ver)      │   │  CLAUDE (fazer)              │
              │  PC + celular   │   │  via Conector da Central     │
              │                 │   │  (servidor MCP)              │
              │ • organizar     │   │ • app do Claude (chat)       │
              │   demandas      │   │ • Claude Code na nuvem,      │
              │ • analisar      │   │   neste repositório          │
              │   resultados    │   │ • rotinas agendadas          │
              │ • revisar e     │   │                              │
              │   aprovar       │   │ lê os mesmos números e       │
              │                 │   │ tarefas e age sobre eles     │
              └─────────────────┘   └──────────────────────────────┘
```

- **O app é onde ele olha:** o que tem para hoje, o que está atrasado, quem espera retorno, como foram os números da semana por cliente, quais relatórios estão prontos para enviar.
- **O Claude é onde ele age:** "cria as tarefas que o Rice pediu", "por que o CPL do Cliente A subiu?", "monta o relatório da semana da Injection", "sobe esse criativo pausado". O Claude enxerga **exatamente os mesmos dados** que o app mostra.
- **Tudo o que um faz, o outro vê na hora.** Tarefa criada pelo Claude aparece no app; tarefa concluída no app some da resposta do Claude.

## 4. Princípio central: uma base, uma porta, três lugares para conversar

1. **Uma base:** todos os dados vivem no **Supabase** do Arthur. Não há segunda cópia: nem planilha, nem arquivo, nem banco do artifact. O protótipo atual (artifact) é aposentado quando o app assumir; seus dados migram.
2. **Uma porta para o Claude:** o **Conector da Central**, um servidor MCP remoto (na Vercel), expõe ferramentas para ler e gravar na base. Toda regra de negócio fica atrás dessa porta: validação, isolamento por projeto, "anúncio sempre pausado".
3. **Três lugares para conversar, todos pela mesma porta:**

| Onde | Como o Claude chega aos dados | Uso típico |
|---|---|---|
| **App do Claude** (chat, celular e PC) | Conector personalizado em claude.ai → Configurações → Conectores, com a URL do Conector da Central | Perguntas rápidas, criar tarefa, ver números |
| **Claude Code na nuvem, neste repositório** (aba Code, celular e PC) | Arquivo `.mcp.json` na raiz do repositório aponta para o Conector. O endereço com o token fica numa **variável de ambiente do ambiente de nuvem**, nunca no repositório | Conversas longas com contexto do projeto (lê `CLAUDE.md` e `projetos/`), análises, relatórios, mudanças no próprio app |
| **Rotinas agendadas do Claude** | Mesmo conector | Rotina diária (demandas novas viram tarefas sugeridas) e semanal (rascunho de relatórios) |

**Plano B obrigatório:** se o ambiente de nuvem não carregar o `.mcp.json`, o repositório traz um script de linha de comando (`scripts/central`) que fala com a mesma base pela API do Supabase usando variáveis de ambiente. O `CLAUDE.md` ensina o Claude a usar um ou outro. **A conversa no repositório nunca pode ficar sem acesso aos dados.**

## 5. Como ele usa no dia a dia

**De manhã (celular):** abre o app → **Hoje**: atrasadas, vencendo hoje, retornos pendentes ("você ficou de responder o Eduardo"), sugestões novas vindas do Trello e WhatsApp para aceitar ou descartar.

**Durante o dia:** joga tudo o que chega na **Caixa de entrada**, colando ou ditando, e organiza depois. Abre o Claude e pede: "resume o que tenho na Legion hoje", "cria tarefa pro Gustavo revisar a LP até sexta".

**Analisando resultados:** abre **Campanhas** ou a página do cliente: investimento, resultados e custo por resultado da semana vs. anterior. Vê algo estranho e pergunta ao Claude, que lê os mesmos números e o histórico de tarefas do cliente.

**Sexta-feira:** **Relatórios** já tem o rascunho de cada cliente, gerado pela rotina semanal em PDF + HTML e anexado. Ele revisa, ajusta, envia pelo WhatsApp (compartilhar do celular) e marca como enviado.

**Contexto permanente:** quando decide algo ("Rice quer relatório às sextas"), fala para o Claude no repositório, que grava em `projetos/<id>/historico.md`. Toda conversa futura já sabe.

## 6. Funcionalidades

### 6.1 Organizar demandas
- **Tarefas:** título, descrição, projeto → cliente (sem cliente = "Geral" do projeto), status (`a_fazer`, `em_andamento` "Fazendo", `aguardando`, `concluida` "Feito"), prazo, origem (`manual`, `trello`, `whatsapp`, `reuniao`, `audio`, `claude`), link para a origem, quem pediu. *(Status do fluxo validado no protótipo; decisão de 04/12/2026.)*
- **Sugestões:** demandas detectadas automaticamente entram na **caixa de entrada** (tabela `caixa_entrada`), como no protótipo; o Arthur aceita (vira tarefa ou retorno) ou descarta. Nunca viram tarefa sozinhas.
- **Retornos pendentes:** "o que eu fiquei de trazer" (prometido) e "quem está sem resposta minha" (sem resposta), com prazo; somem quando resolvidos.
- **Caixa de entrada:** captura rápida de texto ou ditado, a classificar depois (vira tarefa, retorno ou é descartada).
- **Visões:** Hoje (todos os projetos), página do projeto (lista agrupada por cliente; quadro e calendário depois), filtros por projeto.

### 6.2 Analisar resultados
- **Métricas de campanha** por cliente e dia (Meta e Google): investimento, resultados, custo por resultado, comparação com a semana anterior.
- **Painel por cliente:** números da semana + tarefas feitas + próximos passos.
- **Carga por projeto:** quantas tarefas abertas e atrasadas em cada frente.

### 6.3 Relatórios semanais
- Um por cliente por semana (formato na seção 12.1 do desenho e em [automacao-relatorios.md](automacao-relatorios.md)).
- A rotina semanal gera o rascunho (texto + PDF + HTML) e anexa. O Arthur revisa no app e marca `enviado`.
- Anexos: PDF guardado no armazenamento do Supabase; HTML por link.

### 6.4 Claude agindo (ferramentas do Conector)
Mínimo da v1, todas validadas no servidor:
- `resumo_do_dia`, `listar_tarefas`, `criar_tarefa`, `atualizar_tarefa`
- `listar_retornos`, `criar_retorno`, `resolver_retorno`
- `listar_caixa`, `classificar_item_caixa`
- `ver_projeto` (projeto + clientes + números recentes + tarefas abertas)
- `ver_metricas` (cliente, período) e `ver_relatorio` / `salvar_relatorio`

Depois: subir criativo pausado, ler mensagens guardadas do WhatsApp, transcrever áudio.

### 6.5 Contexto dos projetos (no repositório)
- `CLAUDE.md`: regras e mapa.
- `projetos/<id>/README.md`: quem é quem, clientes, combinados.
- `projetos/<id>/historico.md`: decisões com data.
- O Conector cuida dos **dados vivos** (tarefas, números); o repositório cuida do **contexto e das decisões**. As duas coisas juntas dão ao Claude o quadro completo.

## 7. Requisitos não funcionais

- **Celular primeiro:** tudo funciona bem em 375 px; o app é instalável (PWA). Toque mínimo de 44 px. Sem rolagem horizontal.
- **Rápido de abrir:** a tela Hoje carrega em até ~2 s no 4G.
- **Português (pt-BR)**, fuso `America/Sao_Paulo`, datas `dd/MM`, moeda `R$`.
- **Usuário único:** só o Arthur acessa. Login por e-mail e senha, com código no e-mail como plano B (decisão de 05/12/2026). RLS em todas as tabelas.
- **Custo zero ou quase:** planos gratuitos (Supabase, Vercel, GitHub). Nada de VPS paga. O uso do Claude sai do plano dele, sem API paga na v1.
- **Visual:** estilo dashboard denso, tema escuro padrão com alternância, fontes Fira Sans/Fira Code, ícones Lucide, nunca emoji. Referência: [mockups/telas-v3-notion.html](mockups/telas-v3-notion.html) e o protótipo em [../prototipo/index.html](../prototipo/index.html), que já tem os fluxos validados.

## 8. Regras que não mudam

- **Não usar o n8n** conectado ao Claude (é de terceiros). Nada depende dele.
- **Não misturar projetos:** um cliente de um projeto nunca aparece em dado, resposta ou relatório de outro. O Conector filtra.
- **Anúncio sempre pausado** ao criar; ativar só com confirmação explícita na conversa.
- **Nada é enviado para fora** (WhatsApp, e-mail, cliente) sem o Arthur mandar.
- **WhatsApp é só leitura.**
- **Segredos nunca no repositório:** tokens e chaves ficam nas variáveis da Vercel, do Supabase e do ambiente de nuvem do Claude.

## 9. Decisões tomadas

| Decisão | Por quê |
|---|---|
| Supabase como base única | Grátis, Postgres de verdade, RLS, armazenamento de arquivos, acessível pelo app, pelo Conector e por scripts |
| Chaves novas do Supabase (`sb_secret_…`), variável `SUPABASE_SECRET_KEY` | As chaves antigas (`service_role`) deixam de funcionar no fim de 2026. Na nuvem, a chave fica como **segredo de rede** do ambiente `central-projetos` e o Claude nunca a vê |
| Usuário único via `config_central.dono_id` + `privado.eh_dono()` na RLS | Mais simples que `owner_id` em cada linha; fecha tudo por padrão até o login do Arthur ser registrado |
| Conector MCP próprio como porta do Claude | Uma regra de negócio só, servindo chat, Claude Code e rotinas |
| `.mcp.json` no repositório + URL com token em variável de ambiente | A conversa na nuvem, neste repositório, ganha os mesmos dados que o chat |
| O app **não** tem chat com LLM embutido na v1 | O Claude do plano do Arthur já faz isso pelo Conector, sem custo de API. O app oferece botões "Perguntar ao Claude" que abrem o Claude com a pergunta pronta. LLM grátis embutido (ex.: freellmapi) fica como opção futura |
| Repositório único `central-projetos` (contexto + código) | Uma conversa só enxerga tudo: contexto, documentos e código |
| Protótipo (artifact) segue em uso até o app assumir | O Arthur valida o fluxo no dia a dia enquanto o app é construído. Os dados migram na etapa 1 |

## 10. Fora do escopo agora

- Multiusuário (sócios e clientes não acessam).
- Enviar mensagens automaticamente.
- Integração com a plataforma própria do Dominit (quando existir).
- Projetos pessoais.

## 11. O que faria a Central fracassar

- Dar mais trabalho para manter do que economiza.
- O Claude responder com dados diferentes dos que o app mostra.
- Perder o acesso aos dados na conversa pelo celular.
- Misturar dados de clientes.
- Custo mensal relevante.

## 12. Critérios de sucesso

1. O Arthur abre o app **todo dia** e não usa outra lista de tarefas.
2. Pelo celular, numa conversa neste repositório, pergunta "o que tenho hoje na Legion?" e recebe a resposta certa, com os dados da base.
3. Uma tarefa criada pelo Claude aparece no app em segundos, e vice-versa.
4. Sexta-feira, os relatórios de todos os clientes estão em rascunho sem ele montar nada à mão.
5. Ele consegue responder "como estão os números do Cliente X?" em menos de 30 s, pelo app ou pelo Claude.
