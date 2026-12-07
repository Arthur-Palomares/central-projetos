# Rotina da manhã do Claude

Etapas 2 e 3. Roda **todo dia às 7h07** (São Paulo; criada em 07/12 como "Rotina da manhã da Central") e gasta 1 execução agendada por dia do plano Pro.

## O que faz
- Roda depois da sincronização do Trello, que acontece por volta das 6h.
- Abre uma conversa nova na nuvem, neste repositório, no ambiente `central-projetos`, com o conector do **Meta Ads**.
- **Puxa os números do Meta** das contas ativas e grava na Central (etapa 3).
- Monta o resumo da manhã e avisa no celular.
- **No Meta, só lê.** Na Central, só grava métricas. Não aceita sugestão, não cria tarefa e não manda mensagem para ninguém.

## Como é criada
- Agendamento do Claude Code: uma conversa nova a cada execução, com notificação no celular.
- Horário: 7h07 em São Paulo, todo dia (fora do minuto cheio, que costuma atrasar).
- **Conector do Meta Ads:** precisa estar ligado na rotina (claude.ai → Rotinas → Rotina da manhã da Central → conectores). Sem ele, a rotina segue com o resumo e avisa que os números não foram atualizados.
- Para mudar o horário ou pausar, é só pedir numa conversa.

## Coleta do Meta (passo 2 da rotina)
Desde a etapa 3.1 a coleta é **por anúncio e por dia**. Conjunto, campanha e conta são somas.
- Contas: `listar_contas_anuncio` (ou `npx tsx scripts/central contas`). Só as ativas e da plataforma Meta.
- Período: **regrava os últimos 3 dias** (o Meta ajusta números recentes). Se a conta está atrasada (`coletado_ate` mais velho), começa no dia seguinte ao `coletado_ate`, até no máximo 30 dias para trás. Termina sempre **ontem**.
- Leitura no Meta: `ads_get_ad_entities` com `level: ad`, `time_increment: "1"`, campos `id, name, campaign_id, campaign_name, adset_id, adset_name, effective_status, amount_spent, results, impressions, clicks, creative_id`. A resposta vem em páginas (`next_cursor`): leia todas.
- Respostas grandes são salvas em arquivo pelo próprio Claude. Grave **direto dos arquivos**, sem copiar números à mão:
  `npx tsx scripts/central gravar-meta --conta <id> --de AAAA-MM-DD --ate AAAA-MM-DD resposta1.json resposta2.json ...`
  O script (`nucleo/meta.ts`) lê `ad_entities`, ignora dias sem gasto nem impressão, usa a janela de atribuição padrão e trata "Not available" e `mixed` como sem resultado. O período é **substituído inteiro**: rodar de novo não duplica. Toda linha precisa de campanha, conjunto e anúncio; linha por campanha é recusada.
- **Criativos:** para os anúncios que apareceram no período (pegue os `creative_id` distintos), leia `ads_get_creatives` (campos `id, object_type, video_id, thumbnail_url, effective_object_story_id, title, body`) e, para vídeo, `ads_get_ad_videos` (campos `id, picture, permalink_url`). Grave com `gravar_criativos` (gravar de novo é seguro: atualiza e mantém a cópia da miniatura) (ou `npx tsx scripts/central gravar-criativos --arquivo criativos.json`). A miniatura usa o `picture` do vídeo (160 px; o `thumbnail_url` do criativo tem só 64 px). O link é o `permalink_url` (com `https://www.facebook.com` na frente) ou o `effective_object_story_id`. O app copia a miniatura para o armazenamento da Central, porque o link do Meta expira.
- **Instagram:** o conector não dá o link do Instagram de mídia de anúncio (só dos posts da própria conta). Por isso o botão abre o vídeo no Facebook.
- Se o Meta falhar, a rotina **segue** com o resumo e diz em uma linha que os números não foram atualizados.

## WhatsApp (etapa 4)
Só leitura. Lê as conversas liberadas e **nunca responde ninguém**.
- Para cada projeto: `npx tsx scripts/central whatsapp --projeto <id> --desde <ontem>` (ou `ler_whatsapp`). Cada linha traz uma referência `wa:<id>`.
- **Pedido** (alguém pedindo algo ao Arthur) e **prometido** (o Arthur prometeu algo: "vou ver e te aviso", "amanhã te mando") vão para a caixa: `npx tsx scripts/central mandar-caixa --texto "<pedido curto> — \"<trecho>\"" --projeto <id> [--cliente ...] [--pessoa ...] --origem whatsapp --ref wa:<id>`. Mandar de novo a mesma referência não duplica.
- **Sem resposta** não precisa da rotina: a ponte cria o retorno sozinha depois de 4 horas.
- Se o comando `whatsapp` não existir ou falhar, anote em uma linha e siga.

## O texto da rotina

```
Rotina da manhã da Central (repositório central-projetos). No Meta, só leia. Na Central, grave só métricas, criativos e sugestões na caixa: não aceite, não crie e não altere tarefas, e não mande mensagem para ninguém. Nunca crie, ative, pause ou altere anúncio.

1. Leia o CLAUDE.md e o docs/rotina-manha.md.
2. Números do Meta: liste as contas de anúncio ativas (npx tsx scripts/central contas). Para cada conta Meta, leia no conector do Meta Ads os anúncios por dia (level ad, time_increment "1", campos id, name, campaign_id, campaign_name, adset_id, adset_name, effective_status, amount_spent, results, impressions, clicks, creative_id), todas as páginas, do dia seguinte ao último com números (no máximo 30 dias para trás; sempre regrave pelo menos os últimos 3 dias) até ontem. Salve cada resposta em arquivo e grave com: npx tsx scripts/central gravar-meta --conta <id> --de <início> --ate <ontem> <arquivos>. Não copie números à mão. Depois, para os anúncios que apareceram no período, leia os criativos (ads_get_creatives e, se for vídeo, ads_get_ad_videos com picture e permalink_url) e grave com npx tsx scripts/central gravar-criativos --arquivo, no formato do docs/rotina-manha.md. Se o conector do Meta não estiver disponível, ou a leitura ou a gravação falhar, anote o erro e siga.
2b. WhatsApp (só leitura, nunca responda ninguém): para cada projeto, rode npx tsx scripts/central whatsapp --projeto <id> --desde <ontem>. Pedidos feitos ao Arthur e promessas do Arthur ("vou ver e te aviso") vão para a caixa com npx tsx scripts/central mandar-caixa --texto "<pedido curto> — \"<trecho>\"" --projeto <id> --origem whatsapp --ref wa:<id da linha>. Se o comando não existir ou falhar, anote e siga.
3. Pegue os dados pelo Conector da Central (resumo_do_dia, listar_caixa, listar_retornos). Se o servidor "central" não estiver disponível, use o script: npx tsx scripts/central resumo, depois caixa, depois retornos. Se os dois falharem, diga exatamente o erro e pare.
4. Escreva em português, curto, para ler no celular:
   - Hoje: atrasadas e as que vencem hoje, por projeto (no máximo 8 linhas).
   - Anúncios: uma linha por cliente com conta ativa: ontem e os últimos 7 dias (investimento, resultado principal, custo por resultado e a variação contra os 7 anteriores), usando ver_metricas ou o script metricas. Se a coleta falhou, diga em uma linha.
   - Retornos: quem está esperando resposta há mais tempo (no máximo 3), incluindo os "sem resposta" do WhatsApp. Se o resumo disser que a ponte do WhatsApp caiu, diga em uma linha o que fazer.
   - Sugestões na caixa, agrupadas por projeto e cliente. Junte as repetidas ou da mesma entrega. Para cada grupo, proponha um título curto e um prazo (use o prazo do card do Trello quando houver). As marcadas "fechado no Trello" vão como "provavelmente descartar".
   - Trello: se o resumo mostrar ATENÇÃO, diga em uma linha o que fazer (app → Ajustes → Trello).
5. Nunca misture clientes de projetos diferentes no mesmo grupo.
6. Termine com: "Para aceitar: app → Caixa, ou me diga quais grupos viram tarefa."
```
