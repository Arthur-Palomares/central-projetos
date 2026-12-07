# Central: Etapa 3 (Resultados: métricas e relatório semanal). Plano de implementação

*07/12/2026 · status: **plano, aguardando o ok do Arthur** antes do código*

**Objetivo:**
- os números dos anúncios entram sozinhos na Central, todo dia;
- o Arthur vê a semana contra a anterior no app;
- o Claude responde sobre os mesmos números;
- na sexta, o relatório já está em rascunho.

**Pronto quando (teste de aceite):**
- Na sexta, a IQuattro tem rascunho de relatório com os números da semana. Eles batem com o Gerenciador de Anúncios.
- No chat, o Claude explica uma variação de custo usando os mesmos números da tela.

## O que já se sabe (07/12)

- **Única conta nesta etapa:** Meta **CA - iQuattro Main** (BM IQuattro Sistemas). As contas de Dominit, Injection e Legion ficam para quando ele tiver acesso. **Google:** nenhuma conta, fica para depois.
- **A conta tem 5 campanhas ativas, cada uma com um tipo de resultado:**
  - leads do formulário da página;
  - entradas no grupo (evento `LeadComunidade`);
  - visitas ao perfil;
  - vídeo assistido (ThruPlay).
  - Uma campanha aparece como "misto".
- **Somar tudo como "resultados" daria um número sem sentido.** Por isso:
  - o investimento é somado;
  - os resultados ficam **por tipo**;
  - cada conta tem um **resultado principal** (o que entra no "custo por resultado" do relatório).
- O conector **Meta Ads** do Claude já enxerga a conta e lê os números por dia e por campanha. Não é preciso criar app nem token no Meta.

## Arquitetura

```
Rotina da manhã do Claude (7h30, todo dia)        Rotina de sexta do Claude (8h)
  │ conector Meta Ads: ontem e os 2 dias antes      │ ver_metricas + tarefas feitas da semana
  ▼                                                 ▼
gravar_metricas (Conector)  ─────►  Supabase  ◄──── salvar_relatorio (rascunho)
  ou script: gravar-metricas          │
                                      ▼
                     App: Campanhas · painel do cliente · aviso em Hoje
```

- **Coleta:** pela rotina da manhã do Claude, que já vai rodar todo dia para o resumo. Usar a mesma execução custa zero a mais. A Vercel não chama o Meta.
- **Gravação:**
  - uma linha por **conta + dia + campanha** em `metricas_campanha`. Gravar de novo **substitui** a linha, sem duplicar;
  - toda manhã regrava **os últimos 3 dias**, porque o Meta ajusta os números de dias recentes (atribuição);
  - se faltar algum dia (por exemplo, a rotina falhou), preenche até 30 dias para trás.
- **Regras num lugar só:** `nucleo/metricas.ts`, com testes. Conector, script e app usam as mesmas funções.

## Decisões (padrão; ele confirma ou muda)

1. **Cliente da conta:** a conta da IQuattro fica ligada a um cliente **"IQuattro"** (a própria empresa) dentro do projeto IQuattro. Se a IQuattro tiver clientes próprios com contas, eles entram depois.
2. **Resultado principal da conta IQuattro:**
   - **padrão: leads**, somando os leads do formulário da página e as entradas no grupo de WhatsApp (`LeadComunidade`);
   - visitas ao perfil e vídeo assistido aparecem na tela, mas **não** entram no custo por lead.
   - Ele pode mudar a regra da conta em Ajustes.
3. **Coleta pela rotina da manhã**, às **7h30**. Ela passa a fazer as duas coisas: resumo do dia e números do Meta.
   - Se o Meta falhar, o resumo sai do mesmo jeito, com uma linha de aviso.
   - Ela usa o conector Meta Ads **só para ler**: nunca cria, ativa nem altera anúncio.
4. **Relatório semanal:** rotina de **sexta às 8h**.
   - Para cada conta ativa, grava o rascunho da semana (segunda a domingo anteriores) com:
     - investimento, resultado principal, custo por resultado e variação;
     - "o que fizemos" a partir das tarefas concluídas;
     - "próxima semana" a partir das tarefas abertas.
   - **Fica em rascunho.** Quem envia é ele.
   - Gasta 1 execução agendada por semana.
5. **PDF e HTML do relatório:** ficam **para depois**. O rascunho sai em texto, com o "Copiar texto" no formato do WhatsApp que já existe. O PDF continua podendo ser anexado à mão.
6. **Aviso de números velhos:** a tela Hoje e o resumo avisam quando uma conta ativa está há mais de 2 dias sem número novo.
7. **Google Ads:** fica para depois. Quando houver conta, a sugestão é um Script do Google Ads que manda os números para a Central, sem token de desenvolvedor.

## Tarefas

### T1. Base (migração `0006_metricas.sql`)
- [ ] `contas_anuncio` ganha:
  - `resultado_principal text[]`: os tipos de resultado que contam como "o resultado" da conta;
  - `rotulo_resultado text`: por exemplo, "leads".
- [ ] `metricas_campanha` ganha `atualizado_em` (com trigger) e `resultados_tipo jsonb`.
  - `resultados_tipo` guarda os resultados do dia por tipo, como `{"lead": 2, "LeadComunidade": 15}`.
  - `resultados` passa a ser **só o resultado principal**, para as somas ficarem simples.
- [ ] Função `gravar_metricas(p_conta, p_linhas jsonb)`:
  - grava várias linhas de uma vez, substituindo as do mesmo dia e campanha;
  - confere que a conta existe e está ativa;
  - registra a execução em `sincronizacoes` (fonte `meta`).
- [ ] Dados: cliente "IQuattro" no projeto IQuattro e a conta Meta `697545831375214` com resultado principal = leads. Os clientes de exemplo da Injection ("Cliente A" e "Cliente B") são desativados.

### T2. Núcleo (`nucleo/metricas.ts`), testes primeiro
- [ ] `gravarMetricas(conta, linhas)`:
  - valida datas, números e campanha;
  - calcula `resultados` pelo resultado principal da conta;
  - devolve um resumo do tipo "3 dias, 5 campanhas, R$ 612,00".
- [ ] `resumoMetricas(cliente, período)`:
  - investimento, resultado principal e custo por resultado contra o período anterior;
  - quebra **por campanha** e **por tipo de resultado**;
  - série por dia para o gráfico.
- [ ] `situacaoMetricas()`: última data com número de cada conta ativa e aviso de mais de 2 dias.
- [ ] `ver_metricas` passa a usar o resumo novo: semana contra a anterior, campanhas que mais gastaram e maior variação de custo.

### T3. Conector e script
- [ ] Ferramentas novas no Conector:
  - `listar_contas_anuncio`: contas, cliente, projeto, resultado principal, último dia gravado;
  - `gravar_metricas`.
- [ ] Script: `gravar-metricas --arquivo dados.json` e `contas`.
- [ ] `resumo_do_dia` ganha uma linha de métricas: última coleta e aviso.

### T4. App
- [ ] **Campanhas** (menu novo):
  - escolhe o projeto e o cliente; o padrão é o primeiro com conta ativa;
  - cartões com investimento, resultado principal, custo por resultado e variação contra a semana anterior;
  - gráfico de investimento por dia;
  - tabela por campanha: nome, status, investimento, resultado e custo, com o tipo de resultado de cada uma.
- [ ] **Página do cliente:** os mesmos cartões, em versão compacta, com link para Campanhas.
- [ ] **Ajustes → Contas de anúncio:**
  - lista as contas, o cliente, o resultado principal, se está ativa e o último dia com número;
  - permite editar o resultado principal e o rótulo.
- [ ] **Hoje:** aviso quando os números estão velhos.
- [ ] **Modo demonstração:** uma conta falsa com 14 dias de números.

### T5. Rotinas do Claude
- [ ] Atualizar o texto da rotina da manhã em [docs/rotina-manha.md](../../rotina-manha.md) com a coleta do Meta.
- [ ] Escrever a rotina de sexta em `docs/rotina-relatorio.md`.
- [ ] Criar os dois agendamentos, **só depois do ok dele**. A rotina da manhã recebe o conector Meta Ads.

### T6. Documentação
- [ ] `ETAPAS.md`, histórico e [automacao-relatorios.md](../../automacao-relatorios.md).
- [ ] `projetos/iquattro/README.md`: o que entra e como ler os números.

## O que só o Arthur pode fazer

1. **Aprovar este plano**, ou dizer o que muda nas decisões 1 a 7.
2. **Confirmar os horários:** 7h30 todo dia e sexta às 8h.
3. **Conector da Central** (passos 14 e 15 da lista de pendências). As rotinas funcionam sem ele, pelo script, mas o teste de aceite no chat precisa dele.

## Teste de aceite (com ele)

1. Depois do merge, a rotina da manhã roda e a tela Campanhas mostra os números de ontem da IQuattro.
2. Comparar a semana com o Gerenciador de Anúncios: o investimento tem que bater e os leads também. Os leads podem variar por atribuição.
3. Na sexta, o rascunho da IQuattro está em Relatórios com os mesmos números.
4. No chat: "por que o custo por lead da IQuattro mudou?". O Claude responde com os números da Central e aponta a campanha.
