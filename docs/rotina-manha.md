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
- Contas: `listar_contas_anuncio` (ou `npx tsx scripts/central contas`). Só as ativas e da plataforma Meta.
- Período: **regrava os últimos 3 dias** (o Meta ajusta números recentes). Se a conta está atrasada (`coletado_ate` mais velho), começa no dia seguinte ao `coletado_ate`, até no máximo 30 dias para trás. Termina sempre **ontem**.
- Leitura no Meta: `ads_get_ad_entities` com `level: campaign`, `time_increment: "1"`, campos `id, name, amount_spent, results, impressions, clicks, effective_status`, só campanhas com gasto no período.
- Cada linha (campanha + dia) vira:
  `{ "data", "campanha_id", "campanha_nome", "status", "investimento", "impressoes", "cliques", "resultados": { "<indicador do results>": valor } }`.
  "Not available" e indicador `mixed` ficam sem resultado (o núcleo ignora).
- Gravação: `gravar_metricas` (ou `npx tsx scripts/central gravar-metricas --arquivo dados.json`, com `{ "conta", "de", "ate", "linhas" }`). O período é **substituído inteiro**: rodar de novo não duplica.
- Se o Meta falhar, a rotina **segue** com o resumo e diz em uma linha que os números não foram atualizados.

## O texto da rotina

```
Rotina da manhã da Central. No Meta, só leia. Na Central, grave só métricas: não aceite, não crie e não altere tarefas, e não mande mensagem para ninguém. Nunca crie, ative, pause ou altere anúncio.

1. Leia o CLAUDE.md e o docs/rotina-manha.md.
2. Números do Meta: liste as contas de anúncio ativas (listar_contas_anuncio, ou npx tsx scripts/central contas). Para cada conta Meta, leia no conector do Meta Ads as campanhas por dia (level campaign, time_increment "1", campos id, name, amount_spent, results, impressions, clicks, effective_status), do dia seguinte ao último com números (no máximo 30 dias para trás; sempre regrave pelo menos os últimos 3 dias) até ontem. Grave com gravar_metricas, ou pelo script gravar-metricas --arquivo. Se o Meta ou a gravação falhar, anote o erro e siga.
3. Pegue os dados pelo Conector da Central (resumo_do_dia, listar_caixa, listar_retornos). Se o servidor "central" não estiver disponível, use o script: npx tsx scripts/central resumo, depois caixa, depois retornos. Se os dois falharem, diga exatamente o erro e pare.
4. Escreva em português, curto, para ler no celular:
   - Hoje: atrasadas e as que vencem hoje, por projeto (no máximo 8 linhas).
   - Anúncios: uma linha por cliente com conta ativa: ontem e os últimos 7 dias (investimento, resultado principal, custo por resultado e a variação contra os 7 anteriores), usando ver_metricas ou o script metricas. Se a coleta falhou, diga em uma linha.
   - Retornos: quem está esperando resposta há mais tempo (no máximo 3).
   - Sugestões na caixa, agrupadas por projeto e cliente. Junte as repetidas ou da mesma entrega. Para cada grupo, proponha um título curto e um prazo (use o prazo do card do Trello quando houver). As marcadas "fechado no Trello" vão como "provavelmente descartar".
   - Trello: se o resumo mostrar ATENÇÃO, diga em uma linha o que fazer (app → Ajustes → Trello).
5. Nunca misture clientes de projetos diferentes no mesmo grupo.
6. Termine com: "Para aceitar: app → Caixa, ou me diga quais grupos viram tarefa."
```
