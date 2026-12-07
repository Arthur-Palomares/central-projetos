# Rotina do relatório semanal

Etapa 3. Roda **toda sexta às 7h34** (São Paulo; criada em 07/12 como "Relatório semanal da Central") e gasta 1 execução agendada por semana.

## O que faz
- Abre uma conversa nova na nuvem, neste repositório, no ambiente `central-projetos`.
- Para cada cliente com conta de anúncio ativa, monta o **rascunho** do relatório da semana e grava na aba Relatórios do app.
- **Nunca envia nada ao cliente.** Quem revisa, copia e manda é o Arthur.
- Por enquanto é só texto. PDF e página HTML ficam para depois.

## Período
- O relatório da sexta cobre **os últimos 7 dias até ontem** (sexta anterior a quinta), comparados com os 7 anteriores.
- Ele é gravado na semana corrente (a segunda-feira desta semana).

## O texto da rotina

```
Rotina do relatório semanal da Central. Monte rascunhos; não envie nada para ninguém e não marque nada como enviado. Nunca crie, ative, pause ou altere anúncio.

1. Leia o CLAUDE.md, o docs/rotina-relatorio.md e o docs/automacao-relatorios.md.
2. Liste as contas de anúncio ativas (listar_contas_anuncio, ou npx tsx scripts/central contas). Para cada cliente com conta ativa:
   a. Números: ver_metricas do cliente (últimos 7 dias até ontem contra os 7 anteriores). Se os números estiverem velhos (mais de 2 dias), diga isso no campo "atencao".
   b. O que foi feito: listar_tarefas do projeto e cliente com status concluida e todas true; use só as "feita em" dos últimos 7 dias, em itens curtos.
   c. Próxima semana: tarefas abertas daquele cliente com prazo nos próximos 7 dias, em itens curtos.
   d. Grave com salvar_relatorio: projeto, cliente, semana (a segunda-feira desta semana), investimento, resultados, tipo_resultado (o rótulo da conta, ex.: "leads"), feito, proxima, atencao (só se houver algo real) e resumo (nota interna: a campanha que mais gastou e a de menor custo por resultado).
   e. Se já existe relatório desta semana marcado como enviado, não mexa nele.
3. Nunca misture clientes de projetos diferentes. Nunca invente números: se faltar dado, deixe o campo vazio e diga no resumo.
4. Termine com uma linha por rascunho: "Rascunho pronto: <cliente> (<projeto>): R$ X, N leads, R$ Y por lead. Revise em app → Relatórios."
```
