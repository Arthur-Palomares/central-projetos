# Etapa 3.1: Campanhas por conjunto e anúncio, período livre e criativos

*Plano de 07/12/2026. Aguardando o ok do Arthur.*

## O que o Arthur pediu (07/12)
- Escolher o período exato e decidir se compara com o período anterior.
- Ver por campanha, por conjunto e por anúncio, em menus que abrem um dentro do outro.
- No anúncio, ver o criativo: pelo menos a prévia; o vídeo completo se der. Instagram melhor que Facebook.
- Escolher a conta de anúncio no alto da página. É **uma conta por vez**, e a tela mostra a qual projeto ela pertence.
- Puxar **1 ano** de histórico.

## O que o Meta permite (testado em 07/12, só leitura)
- Números por anúncio e por dia, já com a campanha e o conjunto de cada um: **sim**.
- Miniatura do vídeo ou da imagem: **sim**, mas o link expira em poucos dias. Por isso a Central guarda uma cópia.
- Arquivo do vídeo: **não**. Um vídeo voltou sem link de download e outro nem está na biblioteca da conta, porque foi subido pela página.
- Link do post no Facebook: **sim**. Link no Instagram: quando o anúncio tem post no Instagram; confirmo na construção.

## Decisões
1. **Conta única:** o seletor "Conta ▾" fica no alto, à esquerda. Ele lista as contas agrupadas por projeto, e a tela mostra "Projeto · Cliente" da conta escolhida. A escolha fica na URL, para dar para salvar o link.
2. **Período:** atalhos de 7, 14 e 30 dias, este mês e mês passado, mais o **Personalizado** com data de início e fim. O botão "Comparar com o período anterior" usa o mesmo número de dias logo antes. Desligado, os cartões não mostram variação.
3. **Dados por anúncio:** a base passa a guardar os números por **anúncio e por dia**. Conjunto, campanha e conta são somas. O resultado principal continua sendo escolhido por conta, em Ajustes.
4. **Criativo:**
   - ao clicar no anúncio, abre um painel com a miniatura grande, o texto, o título e o tipo (vídeo ou imagem);
   - o painel tem os botões **Ver no Instagram**, quando houver o link, e **Ver no Facebook**;
   - o vídeo completo toca lá, porque o arquivo não vem pelo Meta.
5. **Histórico de 1 ano:** puxado uma vez nesta conversa, pelo conector do Meta, em blocos de até 93 dias.

## Tarefas (testes primeiro)

### T1. Base (migração 0007)
- [ ] Tabela `metricas_anuncio`:
  - uma linha por conta, dia e anúncio;
  - campos: campanha (id, nome), conjunto (id, nome), anúncio (id, nome), status, investimento, impressões, cliques, `resultados_tipo` e tipo do resultado.
- [ ] Tabela `criativos`, uma linha por anúncio:
  - id do criativo, tipo, título, texto;
  - miniatura: o link do Meta e o caminho da cópia;
  - links do Facebook e do Instagram; data de atualização.
- [ ] `gravar_metricas` passa a gravar por anúncio. Continua substituindo o período inteiro, então gravar de novo não duplica.
- [ ] `gravar_criativos`: atualiza os criativos sem apagar a cópia da miniatura.
- [ ] Bucket privado `criativos` no Supabase Storage.
- [ ] A tabela antiga `metricas_campanha` deixa de ser usada. O histórico vem de novo, por anúncio.

### T2. Núcleo e Conector
- [ ] O resumo passa a montar campanha → conjunto → anúncio, cada nível com investimento, resultado, custo e o valor do período anterior.
- [ ] Período livre, com a comparação podendo ser desligada.
- [ ] `ver_metricas` com o nível escolhido (campanha, conjunto ou anúncio) e filtro por campanha.
- [ ] Ferramenta `gravar_criativos` no Conector e no script.

### T3. Cópia das miniaturas
- [ ] Ao abrir a tela, o app copia para o Storage a miniatura que ainda não tem cópia, enquanto o link do Meta vale.
- [ ] O cron diário da Vercel faz o mesmo para as que faltarem.
- [ ] Sem token do Meta na Vercel: o link da miniatura já é público e temporário.

### T4. App
- [ ] Seletor **Conta ▾**.
- [ ] Seletor de período com o Personalizado e o botão de comparação.
- [ ] Tabela em árvore: campanha → conjuntos → anúncios, cada linha abrindo a de baixo.
  - Colunas: investimento, resultado, custo por resultado e variação.
  - No celular, vira lista com a mesma árvore.
- [ ] Anúncio com miniatura pequena na linha e um painel do criativo ao clicar.
- [ ] Gráfico por dia respeitando o período.
- [ ] Modo demonstração com conjuntos, anúncios e miniaturas falsas.

### T5. Rotina e histórico
- [ ] A rotina da manhã passa a ler no nível anúncio e a gravar os criativos novos.
- [ ] Puxar 1 ano da IQuattro (08/12/2025 até ontem) e conferir os totais contra o Meta.
- [ ] Docs, ETAPAS, histórico da construção e o PR.

## Teste de aceite
- Escolho a conta e o período de 01/11 a 30/11, sem comparação.
- A tela mostra os mesmos totais do Gerenciador de Anúncios.
- Abro uma campanha, depois um conjunto, depois um anúncio: vejo a miniatura e o "Ver no Instagram" ou "Ver no Facebook" abre o criativo.
