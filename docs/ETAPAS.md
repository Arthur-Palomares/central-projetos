# Central: etapas de construção

*04/12/2026 · ordem de construção do app, do Conector e das automações*

Leia antes: [ESPECIFICACAO.md](ESPECIFICACAO.md), que diz **o quê** e **por quê**. Este arquivo diz **em que ordem**.

**Como trabalhar cada etapa:**
1. Antes de codar, escreva o plano detalhado da etapa em `docs/superpowers/plans/AAAA-MM-DD-etapa-N-<nome>.md` (skill `superpowers:writing-plans`), com testes primeiro. A etapa 1 já tem um plano ([2026-12-04-etapa-1-nucleo.md](superpowers/plans/2026-12-04-etapa-1-nucleo.md)) que **precisa ser revisado** contra a especificação. Veja "Ajustes ao plano da etapa 1" abaixo.
2. Mostre o plano ao Arthur e espere o ok.
3. Implemente numa branch `etapa-N-<nome>` e abra PR. Ele aprova o merge.
4. Ao terminar, marque a etapa aqui como ✅ com a data e registre o que mudou em `docs/historico-construcao.md`.

**Status:** ⬜ não começou · 🟨 em andamento · ✅ pronta

---

## Etapa 0: Fundação e conexão 🟨

Plano: [2026-12-04-etapa-0-fundacao.md](superpowers/plans/2026-12-04-etapa-0-fundacao.md).

**Objetivo:** provar, antes de qualquer tela, que a base existe e que **o Claude consegue ler e gravar nela a partir de uma conversa na nuvem neste repositório**. É o requisito número 1 do Arthur.

- Projeto Supabase **novo** chamado `central` (região `sa-east-1`), na conta do Arthur. Mostrar o custo ao Arthur antes de criar; deve ser US$ 0.
- Esquema inicial com RLS: `projetos`, `clientes`, `pessoas`, `tarefas`, `retornos`, `caixa_entrada`, `relatorios`, `relatorio_anexos`, `metricas_campanha`, `contas_anuncio`, `sincronizacoes`. Isso já cobre o que o protótipo usa e o que vem depois.
- Seed com os 4 projetos, cores e clientes conhecidos.
- **Script `scripts/central`** (Node/TS, roda com `npx tsx`) para listar e criar tarefas e ver projeto/métricas pela API do Supabase, usando `SUPABASE_URL` e a chave secreta (`SUPABASE_SECRET_KEY` no PC; segredo de rede na nuvem). É o plano B de acesso.
- Documentar no `CLAUDE.md` como a conversa acessa os dados.
- **Configurar com o Arthur o ambiente de nuvem do Claude Code:**
  - variáveis de ambiente com as chaves;
  - acesso de rede liberado para o host exato do projeto (`etzhycurdmspcjerqmoq.supabase.co`; o ambiente não aceita `*`) e, depois, para o domínio do Conector na Vercel.
- **Teste de aceite:** numa conversa **nova, na nuvem, aberta pelo celular**, neste repositório, o Claude responde "quantas tarefas abertas tenho por projeto?" lendo a base, e cria uma tarefa que aparece no painel do Supabase.

## Etapa 1: Núcleo conectado (app + Conector) 🟨

Plano (revisado na etapa 0): [2026-12-04-etapa-1-nucleo.md](superpowers/plans/2026-12-04-etapa-1-nucleo.md).

**Objetivo:** o Arthur troca o protótipo pelo app e conversa com o Claude sobre os mesmos dados, no chat ou no repositório.

- App Next.js na **pasta `app/` deste repositório**, publicado na Vercel (projeto novo, plano grátis), instalável no celular.
- Login por **e-mail e senha** (pedido do Arthur em 05/12); plano B por código no e-mail. Só o Arthur.
- Telas, seguindo o protótipo e o mockup:
  - **Hoje:** KPIs, atrasadas, hoje, próximos 7 dias, sugestões, carga por projeto.
  - **Projeto:** lista por cliente, painel da tarefa, nova tarefa.
  - **Retornos pendentes.**
  - **Caixa de entrada**, com ditado no celular.
  - **Relatórios:** lista, edição, anexos PDF/HTML, "copiar texto", marcar enviado.
- **Conector da Central** (MCP em `app/api/mcp/<token>`) com as ferramentas da seção 6.4 da especificação, inclusive `ver_metricas`, mais `mandar_para_caixa`.
- **`.mcp.json`** na raiz do repositório apontando para o Conector via variável de ambiente (`CENTRAL_MCP_URL`). Plano B: `scripts/central`.
- Conector adicionado no app do Claude (claude.ai → Conectores).
- Migrar os dados do protótipo (artifact) para o Supabase.
- **Teste de aceite:** criar tarefa pelo Claude no celular (chat **e** repositório) e vê-la no app; concluir no app e o Claude deixar de listá-la.
- **Situação em 05/12/2026:**
  - Código pronto na branch `etapa-1-nucleo`: app, Conector com 14 ferramentas, agendamento diário e app instalável.
  - Projeto `central` criado na Vercel.
  - Protótipo comparado com a base: nada a migrar.
  - Falta o Arthur: conectar o GitHub na Vercel, cadastrar as duas chaves secretas, configurar o login no Supabase e adicionar o conector.
  - Depois disso, o teste de aceite.
- **Situação em 07/12/2026:** PR #2 mesclado e publicado na Vercel. O Arthur entrou com e-mail e senha e já é o dono. Falta: Conector no claude.ai e no ambiente, e o teste de aceite.

## Etapa 2: Demandas entrando sozinhas (Trello) 🟨

Plano: [2026-12-05-etapa-2-trello.md](superpowers/plans/2026-12-05-etapa-2-trello.md).

- Sincronização do Trello da IQuattro (só leitura), com cron diário da Vercel e botão "Sincronizar agora".
- Cards novos entram como **sugestão**; cards já aceitos são atualizados sem duplicar.
- Rotina diária do Claude: resumo da manhã + sugestões agrupadas.
- **Teste de aceite:** um card novo no Trello aparece como sugestão no app no dia seguinte, sem duplicar ao sincronizar de novo.
- **Situação em 05/12/2026:**
  - Código pronto na branch `etapa-2-trello`, que depende da etapa 1;
  - migração `0005` aplicada no Supabase.
  - Falta o Arthur:
    - aprovar as decisões do plano;
    - criar a chave e o token do Trello e cadastrá-los na Vercel;
    - escolher o quadro em Ajustes;
    - aprovar o horário da rotina da manhã.
- **Situação em 07/12/2026:** PR #3 mesclado e publicado. Falta: chave e token do Trello na Vercel, escolher o quadro em Ajustes e o teste de aceite.

## Etapa 3: Resultados (métricas e relatórios automáticos) 🟨

Plano: [2026-12-07-etapa-3-resultados.md](superpowers/plans/2026-12-07-etapa-3-resultados.md), aprovado em 07/12. Código no ar desde 07/12 (PR #4) e as duas rotinas criadas (todo dia 7h07; sexta 7h34). Falta ligar o conector do Meta Ads na rotina da manhã e o teste de aceite da sexta.

- **Só a conta Meta da IQuattro** (CA - iQuattro Main) por enquanto. Dominit, Injection e Legion entram quando o Arthur tiver acesso. Google fica para depois.
- **Coleta:** a rotina da manhã do Claude (7h30) lê o Meta pelo conector, só leitura, e grava com `gravar_metricas`. Sem token do Meta na Vercel. Ver [rotina-manha.md](rotina-manha.md).
- **Resultado principal** por conta (IQuattro: leads do site + LeadComunidade), escolhido em Ajustes → Contas de anúncio. Vale também para os dias já gravados.
- **App:** tela **Campanhas** (cartões, investimento por dia, tabela por campanha, 7/14/30 dias), cartões compactos na página do projeto, aviso no Hoje quando os números passam de 2 dias.
- **Conector:** `ver_metricas`, `listar_contas_anuncio` e `gravar_metricas` (17 ferramentas). O `resumo_do_dia` mostra a situação das contas.
- **Relatório:** rotina de sexta às 8h, rascunho em texto por cliente com conta ativa. Ver [rotina-relatorio.md](rotina-relatorio.md). PDF e HTML ficam para depois.
- **Teste de aceite:** na sexta, cada cliente ativo tem rascunho com os números certos, e o Claude explica uma variação de custo usando os mesmos dados da tela.

### Etapa 3.1: Campanhas por conjunto e anúncio 🟨

Plano: [2026-12-07-etapa-3-1-campanhas.md](superpowers/plans/2026-12-07-etapa-3-1-campanhas.md), aprovado em 07/12. Código no ar desde 07/12 (PR #5); migração `0007` aplicada; rotina da manhã já coleta por anúncio. Falta o teste de aceite do Arthur.

- **Métricas por anúncio e por dia** (`metricas_anuncio`). Conjunto, campanha e conta são somas.
- **Tela Campanhas:** seletor de conta (uma por vez, com o projeto), período livre com 7/14/30 dias, este mês e mês passado, comparação com o período anterior ligável, árvore campanha → conjunto → anúncio.
- **Criativos:** miniatura de cada anúncio (copiada para o armazenamento da Central, porque o link do Meta expira), texto, e o vídeo abre no Facebook. O link do Instagram não vem no conector para mídia de anúncio.
- **Histórico:** 1 ano carregado (08/12/2025 a 06/12/2026), conferido com o Meta bloco a bloco. Diferença de R$ 2,72 no último bloco, numa campanha de leads (provável anúncio apagado).
- **Coleta:** `gravar-meta` lê os arquivos do Meta direto, sem copiar números à mão. Ver [rotina-manha.md](rotina-manha.md).
- **Teste de aceite:** abrir Campanhas, trocar período, comparar, abrir uma campanha até o anúncio e ver o criativo; os totais batem com o Gerenciador de Anúncios.

## Etapa 4: WhatsApp (só leitura) 🟨 código pronto, falta instalar a ponte

- Plano: [2026-12-07-etapa-4-whatsapp.md](superpowers/plans/2026-12-07-etapa-4-whatsapp.md). Instalação: [ponte-whatsapp.md](ponte-whatsapp.md).

- Ponte `whatsapp-mcp` numa VM grátis do Google Cloud. Só as conversas da lista permitida vão para a base.
- Mensagens viram sugestões de tarefa; retornos "sem resposta" e "prometido" detectados.
- Alerta no app se a ponte cair.
- **Teste de aceite:** um pedido do Rice no WhatsApp aparece como sugestão na Legion, e a Central avisa quando o Eduardo está sem resposta há mais de 4 horas (noite e fim de semana contam). Conversa não liberada não aparece em lugar nenhum; ponte desligada gera aviso no Hoje em até 30 minutos.

## Etapa 5: Claude agindo nos anúncios ⬜

- Subir criativo pelo Claude, sempre **pausado**, sabendo de qual cliente é cada conta.
- Ações sugeridas a partir das métricas ("pausar anúncio X com CPL alto?"), executadas só com confirmação.

## Etapa 6: Áudio e reuniões ⬜

- Upload de áudio ou gravação → transcrição (Groq) → tarefas sugeridas.

---

## Ajustes ao plano da etapa 1 (✅ aplicados em 04/12/2026)

O plano em `superpowers/plans/2026-12-04-etapa-1-nucleo.md` foi revisado na etapa 0 com estes pontos:

1. **Repositório:** o código vai para **este repositório** (`Arthur-Palomares/central-projetos`), na pasta `app/`, e não para um repositório separado `central`. Clone local fora do OneDrive (ex.: `C:\dev\central-projetos`), porque `node_modules` trava a sincronização.
2. **Ordem:** a parte de banco e acesso do Claude (tasks 2 e 7) vem **primeiro**, na etapa 0.
3. **Escopo:** incluir retornos, caixa de entrada e relatórios com anexos, que o protótipo já validou. O Trello sai para a etapa 2.
4. **Acesso na nuvem:** adicionar `.mcp.json` + variáveis de ambiente + plano B `scripts/central`.
5. **Sem chat com LLM embutido** no app. Botões "Perguntar ao Claude" abrem o Claude com a pergunta pronta.
6. O design system já está descrito nas "Global Constraints" do plano. O mockup está em `docs/mockups/`.
