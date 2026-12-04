# Central de Projetos — Documento de Desenho

*04/12/2026 · status: pronto para aprovação*

## 1. Intenção (o porquê)

Hoje as demandas de quatro frentes profissionais chegam espalhadas: Trello, WhatsApp pessoal, reuniões e plataformas próprias. A Central junta tudo num lugar só, acessível **pelo PC e pelo celular**, para você parar de caçar demanda e trabalhar com autonomia.

A Central tem duas faces sobre o **mesmo banco de dados**:
- **App (ver e mexer):** tarefas, relatórios e campanhas por projeto e cliente.
- **Claude (pedir):** no app do Claude, no celular ou no PC, você pergunta, cria tarefa, gera relatório e sobe criativo, com acesso a tudo que a Central sabe.

## 2. Projetos e pessoas

| Projeto | Tipo | Stakeholder(s) | Por onde chegam as demandas |
|---|---|---|---|
| **IQuattro** | freela robusto | Flávio, Gustavo | Trello |
| **Dominit** | emprego principal (TI) | Eduardo | WhatsApp; terá uma plataforma própria |
| **Injection** | sociedade com amigo | Marcos Brito | a definir; **vários clientes** |
| **Legion Elite** | freela | Rice Davidson | WhatsApp |

A estrutura é **Projeto → Cliente(s)**. Todo projeto tem pelo menos um cliente; a Injection tem vários.

## 3. Objetivos

1. **Demandas centralizadas:** tarefas entram sozinhas a partir do Trello (IQuattro) e do WhatsApp (Rice, Dominit). Cada uma mostra de onde veio e quem pediu, com link para a origem.
2. **Relatório semanal por cliente:** com o que foi feito nos anúncios (otimizações) e o plano da próxima semana, objetivo e claro. A rotina gera o rascunho, você revisa no app e envia.
3. **Visão de campanha (Google e Meta)** por cliente, para seu próprio acompanhamento.
4. **Claude pelo celular** com acesso a tudo: perguntar ("o que o Rice pediu essa semana?"), criar tarefas, gerar relatórios.
5. **Subir criativos pelo Claude** no Meta e no Google, sabendo de qual cliente é cada conta.
6. **Retornos pendentes no WhatsApp:** a Central aponta (a) **o que você ficou de trazer** ("vou ver e te aviso", "amanhã te mando") e ainda não trouxe, e (b) **mensagens de stakeholder sem resposta sua** há mais de X horas. O item (b) sai da contagem de mensagens recebidas × enviadas por conversa e não precisa de IA. O item (a) é detectado pela rotina diária e vira um "retorno" com prazo, que some quando você responde sobre o assunto ou marca como resolvido.
7. **Áudio e reunião viram tarefas** (etapa posterior): áudio de WhatsApp, gravação presencial ou transcrição de reunião geram tarefas para você revisar.

## 4. Fora do escopo (por enquanto)

- Enviar mensagens de WhatsApp automaticamente. O WhatsApp é **só leitura**.
- Integrar a plataforma própria do Dominit (ainda não existe; entra depois).
- Os fóruns e projetos pessoais. O foco agora são os 4 profissionais.
- Multiusuário. A Central é só sua; ninguém dos projetos acessa.

## 5. Anti-objetivos (o que faria isso ser um fracasso)

- **Usar o n8n conectado ao Claude.** Ele é de terceiros (estrutura "OPEN"). Nada da Central depende dele.
- **Misturar dados entre projetos.** Cliente do Rice nunca aparece em relatório do Eduardo.
- **Anúncio ativado sem você confirmar.** Todo anúncio ou campanha sobe **pausado**.
- **Banimento do seu número pessoal** por uso agressivo do WhatsApp.
- **Virar mais uma coisa para manter.** Se a Central exige mais cuidado do que economiza, falhou.
- **Custo mensal relevante.** Nada de VPS paga; ficar nos planos grátis sempre que possível.

## 6. Restrições

- Tudo na nuvem; funciona com o PC desligado.
- Sem compra de VPS. Planos gratuitos: Supabase, Vercel, Google Cloud "Always Free", AdLoop Cloud, Groq.
- WhatsApp **pessoal**, ligado como aparelho conectado (não oficial), usado só para leitura.
- Todo o código fica num **repositório no GitHub** seu, para dar para mexer pelo Claude Code no celular (claude.ai/code).
- Os dados do WhatsApp **não** ficam numa pasta sincronizada (OneDrive etc.), por recomendação do próprio projeto.

## 7. Caminhos considerados

| Caminho | Resumo | Por que não / por que sim |
|---|---|---|
| **A) Central própria** (app + banco + rotinas + conector) | O que este documento descreve | **Escolhido.** Atende tudo, é seu e cresce em etapas sem jogar nada fora. |
| B) Repositório de arquivos `.md` | Rotinas escrevem arquivos; você lê no GitHub/Claude | Rápido e barato, mas sem painel, sem tarefas clicáveis e sem campanhas. Acabaria reescrito como A. |
| C) Notion/ClickUp como central | Claude escreve na ferramenta pronta | WhatsApp e campanhas ficam de fora, mais uma assinatura e dados presos. |

Decisões tomadas no caminho:
- **WhatsApp:** `verygoodplugins/whatsapp-mcp`, numa **VM gratuita do Google Cloud** (e2-micro "Always Free"). Escolhida no lugar do seu PC (não fica sempre ligado) e de API paga (custo, e terceiro lendo conversa pessoal).
- **Transcrição de áudio:** via Groq (compatível com OpenAI), não whisper local, porque a VM grátis é fraca demais.
- **Google Ads:** **AdLoop Cloud** (lê e edita, com prévia antes de aplicar). O servidor oficial do Google só lê.
- **Meta Ads:** o **conector oficial do Meta** que você já tem no Claude.

## 8. Arquitetura

```
                 ┌──────────── Nuvem ────────────────────────────────────┐
WhatsApp pessoal │ VM Google Cloud (grátis)                              │
  (QR, só leitura)──► whatsapp-mcp ──webhook──┐                           │
                 │                            ▼                           │
Trello IQuattro ─┼─► Rotinas agendadas ──► SUPABASE (banco central) ◄──┐  │
Meta / Google ───┤   do Claude (diárias,      │                         │  │
Áudio/reunião ───┘   semanais)                ├─► APP (Vercel) ◄── você │  │
                 │                            │    PC + celular (PWA)   │  │
                 │                            └─► CONECTOR DA CENTRAL ──┘  │
                 │                                (MCP, Vercel, com login) │
                 └─────────────────────────────────────┬──────────────────┘
                                                       ▼
          Claude (app no celular/PC) com os conectores:
            Central · Meta Ads · AdLoop (Google Ads) · Trello · Drive · Agenda
```

### 8.1 Peças

| Peça | Onde | Papel |
|---|---|---|
| **Banco** | Supabase (projeto novo, conta sua) | Projetos, clientes, contas de anúncio, tarefas, mensagens relevantes, relatórios, métricas. |
| **App** | Next.js na Vercel, instalável no celular | Ver e mexer em tarefas, ver e aprovar relatórios, ver campanhas. Login só seu. |
| **Conector da Central** | Servidor MCP remoto na Vercel, com autenticação | Ferramentas para o Claude: listar e criar tarefas, buscar mensagens do WhatsApp guardadas, buscar dados de cliente e conta, gerar e salvar relatório. |
| **Ponte do WhatsApp** | VM e2-micro no Google Cloud | Roda o `whatsapp-mcp` 24h. Envia **só as mensagens das conversas da lista permitida** (contatos e grupos dos stakeholders) ao Supabase por webhook. **Não é exposto à internet como conector**: o Claude lê o WhatsApp pelo conector da Central. |
| **Rotinas** | Rotinas agendadas do Claude (nuvem) | Diária: Trello e mensagens novas viram tarefas. Semanal: rascunho de relatório por cliente. Sob demanda: áudio vira tarefas. |
| **Google Ads** | AdLoop Cloud | Leitura e edição com prévia. |
| **Meta Ads** | Conector oficial do Meta | Métricas e subida de criativos. |
| **Código** | Repositório GitHub (privado) | App, conector, scripts da VM, migrações do banco e instruções das rotinas. |

### 8.2 Modelo de dados (inicial)

- `projetos` (IQuattro, Dominit, Injection, Legion Elite)
- `clientes` (pertence a um projeto)
- `contas_anuncio` (cliente, plataforma meta/google, id da conta, página, pixel, padrão de nome)
- `pessoas` (stakeholders, com telefone ou id do WhatsApp e projeto/cliente)
- `fontes_whatsapp` (lista permitida de conversas → projeto/cliente)
- `mensagens` (só das conversas permitidas; texto, transcrição, data, autor)
- `tarefas` (título, descrição, projeto, cliente, origem [trello|whatsapp|audio|manual], link/ref da origem, quem pediu, status, prazo)
- `retornos` (pessoa, projeto/cliente, assunto, tipo [prometido|sem_resposta], mensagem de origem, desde quando, prazo, status [aberto|resolvido])
- `relatorios` (cliente, semana, conteúdo, status [rascunho|aprovado|enviado])

*Observação:* a ponte do WhatsApp guarda as mensagens **enviadas por você** nas conversas permitidas, não só as recebidas. Sem isso não dá pra saber o que está sem resposta.
- `metricas_campanha` (cliente, plataforma, data, gasto, resultados principais)

### 8.3 Regras de segurança

- **Lista permitida no WhatsApp:** só as conversas cadastradas saem da VM. O resto da sua vida pessoal não vai para o banco.
- O conector da Central e o app exigem **login seu**. As chaves do WhatsApp ficam só na VM.
- **Anúncios sempre pausados** ao criar; ativar exige a sua confirmação explícita no chat.
- O Claude não envia mensagem de WhatsApp nem relatório para cliente sem você mandar.

## 9. Etapas

| # | Etapa | Entrega que você sente |
|---|---|---|
| **1** | **Núcleo:** repositório, Supabase, app com tarefas, conector da Central, rotina diária do Trello | Abre o celular de manhã e as tarefas da IQuattro estão lá; o Claude responde "o que tenho hoje?" |
| **2** | **WhatsApp:** VM grátis, ponte, lista permitida, mensagens viram tarefas, retornos pendentes | Pedido do Rice no WhatsApp aparece como tarefa da Legion Elite, e a Central lembra que você ficou de responder o Eduardo |
| **3** | **Clientes e anúncios:** cadastro de clientes e contas, AdLoop + Meta, subida de criativo pelo Claude | "Sobe esse vídeo pro Cliente A da Injection" funciona pelo celular, pausado |
| **4** | **Relatórios e campanhas:** métricas no banco, rascunho semanal por cliente, telas no app | Sexta-feira o relatório de cada cliente está pronto para revisar e enviar |
| **5** | **Áudio e reuniões:** transcrição (Groq), reunião/gravação vira tarefas | Grava a reunião presencial, manda, e as tarefas aparecem para revisar |

## 10. Deixado para quem for construir

- Escolha de bibliotecas e frameworks dentro de Next.js + Supabase.
- Desenho visual do app (seguindo o esboço de lista agrupada por projeto).
- Como autenticar o conector remoto (o que o Claude suportar para conectores personalizados).
- Formato exato do relatório, com base nos que você já envia hoje.
- Detalhes de configuração da VM: região grátis, firewall, reinício automático.

## 11. Decisões tomadas por Claude (revise)

Saíram da revisão técnica do documento. Cada uma pode ser trocada.

- **Trello só leitura na etapa 1:** entram os cards dos quadros e listas que você indicar, atribuídos a você. Concluir na Central **não** move o card no Trello; a sincronização nos dois sentidos fica para depois, se fizer falta.
- **WhatsApp vira "tarefa sugerida", não tarefa direta:** a rotina diária lê as mensagens novas das conversas permitidas (em grupo, de todos), agrupa o que é do mesmo assunto e propõe tarefas. Você aceita ou descarta no app. Isso evita lixo e duplicata.
- **Coleta com reserva:** a coleta de dados (Trello, métricas Meta/Google) roda em rotinas do Claude e, se elas não alcançarem algum serviço, em agendamentos na própria Vercel (cron) com tokens de API. As rotinas do Claude ficam com o trabalho de "pensar": extrair tarefas e redigir relatórios.
- **Ponte do WhatsApp:** antes da etapa 2, confirmar se o webhook do `whatsapp-mcp` atende. Se não, um pequeno script na VM lê o banco local e envia ao Supabase só as conversas permitidas.
- **Alerta de desconexão:** se a ponte cair (o aparelho conectado expira se o celular ficar ~14 dias offline, ou a VM reinicia), o app mostra um aviso vermelho e o Claude avisa na rotina diária.
- **Arquivos fora do Supabase:** criativos ficam no Drive ou anexados no chat. Áudio é apagado depois de transcrito. Assim o plano grátis (1 GB) não enche.
- **Conector com login OAuth** via Supabase Auth, que é o que os conectores personalizados do Claude esperam.
- **"Sempre pausado" no Meta:** na etapa 3 é uma regra dada ao Claude (o conector permite pausado, mas não obriga). Se a subida passar a ser feita por ferramenta da Central, a trava vira código.
- **Entrada de áudio (etapa 5):** upload no app e áudios das conversas permitidas do WhatsApp. O upload dispara o processamento na hora, pela Vercel.

## 12. Respostas do usuário (04/12/2026)

1. **Plano do Claude: Pro.** O limite de execuções agendadas é menor. Por isso a **coleta de dados (Trello, métricas) fica nos agendamentos da Vercel** desde o início, e as rotinas do Claude ficam só com o que exige pensar: uma rotina diária (tarefas sugeridas) e uma semanal (rascunhos de relatório). *(Isso substitui a "coleta com reserva" da seção 11.)*
2. **Google Ads: usuário em cada conta, e os clientes aceitam o AdLoop.** O AdLoop entra com o seu login Google e enxerga todas as contas a que você tem acesso; não precisa de MCC. O mapa cliente → conta fica na tabela `contas_anuncio`.
3. **Dominit permite** o uso de contas pessoais na nuvem e de IA. O Dominit entra na lista permitida do WhatsApp.
4. **O relatório chega por PDF no WhatsApp.** O exemplo enviado (plano de canais da IQuattro) é um deck estratégico completo. O relatório semanal é **muito mais curto**, mas segue o mesmo cuidado visual.

### 12.1 Formato do relatório semanal (1 página, PDF)

```
[Logo/nome do cliente]           Semana 49 · 01–07/12
─────────────────────────────────────────────────────
 Investimento   Resultados   Custo/resultado   vs. semana anterior
 R$ 1.240       38 leads     R$ 32,60          ▼ 12%
─────────────────────────────────────────────────────
O que fizemos
 • (3 a 5 frases curtas: otimizações nos anúncios)
Próxima semana
 • (3 a 5 frases curtas: plano)
Ponto de atenção (opcional, 1 linha)
```

- Números vêm de `metricas_campanha`. O "o que fizemos" sai das tarefas concluídas do cliente na semana, mais o histórico de alterações do Meta e do Google. O Claude redige, e você ajusta no app.
- **Envio:** como o WhatsApp é só leitura, o app gera o PDF e abre o "compartilhar" do celular. Você escolhe a conversa do cliente e envia. Status vai para `enviado` quando você toca em "marquei como enviado".
