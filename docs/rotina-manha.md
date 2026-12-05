# Rotina da manhã do Claude

Etapa 2. **Ainda não foi criada:** espera o ok do Arthur no horário (padrão: **7h30**, todo dia). Ela gasta 1 execução agendada por dia do plano Pro.

## O que faz
- Roda depois da sincronização do Trello, que acontece por volta das 6h.
- Abre uma conversa nova na nuvem, neste repositório, no ambiente `central-projetos`.
- Monta o resumo da manhã e avisa no celular.
- **Só lê.** Não aceita sugestão, não cria tarefa e não manda mensagem para ninguém.

## Como é criada
- Agendamento do Claude Code: uma conversa nova a cada execução, com notificação no celular.
- Horário: 7h30 em São Paulo, todo dia.
- Para mudar o horário ou pausar, é só pedir numa conversa.

## O texto da rotina

```
Rotina da manhã da Central. Só leitura e resumo: não aceite, não crie e não altere nada, e não mande mensagem para ninguém.

1. Leia o CLAUDE.md.
2. Pegue os dados pelo Conector da Central (resumo_do_dia, listar_caixa, listar_retornos). Se o servidor "central" não estiver disponível, use o script: npx tsx scripts/central resumo, depois caixa, depois retornos. Se os dois falharem, diga exatamente o erro e pare.
3. Escreva em português, curto, para ler no celular:
   - Hoje: atrasadas e as que vencem hoje, por projeto (no máximo 8 linhas).
   - Retornos: quem está esperando resposta há mais tempo (no máximo 3).
   - Sugestões na caixa, agrupadas por projeto e cliente. Junte as repetidas ou da mesma entrega. Para cada grupo, proponha um título curto e um prazo (use o prazo do card do Trello quando houver). As marcadas "fechado no Trello" vão como "provavelmente descartar".
   - Trello: se o resumo mostrar ATENÇÃO, diga em uma linha o que fazer (app → Ajustes → Trello).
4. Nunca misture clientes de projetos diferentes no mesmo grupo.
5. Termine com: "Para aceitar: app → Caixa, ou me diga quais grupos viram tarefa."
```
