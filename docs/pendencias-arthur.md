# O que só o Arthur pode fazer

*Atualizado em 05/12/2026. Quando terminar um item, avise numa conversa deste repositório. O Claude risca o item e faz a parte dele.*

**Situação:**
- **Etapa 1** (app + Conector): código pronto no PR #2.
- **Etapa 2** (Trello): código pronto no PR #3.
- **O que falta é com você:** contas, chaves e aprovações.

Nunca cole chave, token ou senha no chat. Elas vão direto na Vercel ou no Supabase. Para mim, mande só o **endereço** do app.

---

## Etapa 3 (07/12)
- **Ligar o conector do Meta Ads na rotina da manhã.** No claude.ai: Rotinas (ou Code → Agendamentos) → **Rotina da manhã da Central** → Conectores → marque **Meta Ads**. Sem isso a rotina roda, mas não atualiza os números. (Eu não consigo ligar conector numa rotina por aqui.)
- **Teste de aceite na sexta 11/12:** depois das 7h34, abra o app → Relatórios. Tem que haver o rascunho da IQuattro com os números iguais aos da tela Campanhas. Pergunte ao Claude por que o custo por lead mudou: ele tem que explicar com os mesmos números.

## Hoje (pelo celular, ~10 min)

1. **Teste de aceite da etapa 0:**
   - abra uma conversa **nova** no Claude Code (aba Code), no ambiente `central-projetos`, repositório `central-projetos`;
   - pergunte: *"quantas tarefas abertas tenho por projeto?"*. Tem que responder com os 4 projetos (hoje, 0 em cada);
   - depois peça: *"cria uma tarefa de teste na Legion: testar a Central, para amanhã"*. Tem que confirmar a criação.
2. **Responda nesta conversa:**
   - As decisões da etapa 2 estão ok? Estão no PR #3:
     - você escolhe o quadro no app;
     - padrão: só os cards atribuídos a você;
     - card fechado no Trello só ganha uma marca e não conclui a tarefa.
   - Que horário para o resumo da manhã no celular? Sugestão: 7h30.

## Amanhã, em casa (no computador, ~40 min, nesta ordem)

### Supabase (supabase.com → projeto `central`)
3. **Chave para a Vercel:** Project Settings → API Keys → Secret keys → **Add new secret key**, nome `vercel` → copie.
4. **Seu usuário com senha:**
   - Authentication → Users → **Add user** → **Create new user**;
   - seu e-mail e uma senha, com **Auto Confirm User** marcado.
   - O Supabase não aceita senha com menos de 6 caracteres.
   - Use uma senha longa e salve no gerenciador de senhas do celular: ele preenche sozinho, e o endereço do app é aberto na internet.
5. **Fechar o cadastro:** Authentication → Sign In / Providers → desligue **Allow new users to sign up**.

### Trello (só leitura)
6. **Chave da API:**
   - trello.com/power-ups/admin → **New**;
   - workspace pessoal, nome `Central`;
   - copie a **API key**.
7. **Token:** abra `https://trello.com/1/authorize?expiration=never&scope=read&response_type=token&name=Central&key=SUA_API_KEY` → **Permitir** → copie o token.

### Vercel (vercel.com → projeto `central`)
8. **Ligar o GitHub:**
   - Settings → Git → **Connect Git Repository** → GitHub → `central-projetos`;
   - se o repositório não aparecer, clique em "Configure GitHub App" e dê acesso a ele.
9. **Variáveis:** Settings → Environment Variables. Marque **Production** e **Sensitive** em cada uma:
   - `SUPABASE_SECRET_KEY`: a chave do passo 3;
   - `CENTRAL_MCP_TOKEN`: uma sequência de **32 ou mais letras e números**, sem símbolos (o gerador de senhas do navegador serve). Guarde: ela vai nos passos 14 e 15;
   - `TRELLO_API_KEY`: a do passo 6;
   - `TRELLO_TOKEN`: o do passo 7.

### GitHub
10. **Aprovar o PR #2** (etapa 1). A Vercel publica sozinha.
    - Me avise. Eu aponto o PR #3 para a `main`.
    - Pegue o endereço em Vercel → Settings → Domains (algo como `central-xxxx.vercel.app`) e me mande.
11. **Aprovar o PR #3** (etapa 2). A Vercel publica de novo.

### No celular
12. **Primeiro login:**
    - abra o endereço e entre com e-mail e senha;
    - vai aparecer "Login feito, falta liberar": me avise, que eu ligo você como dono.
13. **Instalar o app:**
    - iPhone: no Safari, Compartilhar → **Adicionar à Tela de Início**;
    - Android: no Chrome, ⋮ → **Instalar app**.
14. **Conector no chat do Claude:**
    - claude.ai → Configurações → Conectores → **Adicionar conector personalizado**;
    - nome `Central`;
    - URL `https://SEU_ENDERECO/api/mcp/SEU_CENTRAL_MCP_TOKEN`.
15. **Conector nas conversas do repositório:**
    - na configuração do ambiente `central-projetos`, crie a variável `CENTRAL_MCP_URL` com a mesma URL do passo 14;
    - eu peço para liberar o endereço da Vercel na rede do ambiente, e você só aprova.
16. **Trello no app:** Ajustes → Trello → **Adicionar quadro** (o da IQuattro, projeto IQuattro) → **Sincronizar agora**.

### Testes de aceite
17. **Etapa 1:**
    - no chat do Claude: *"cria tarefa pro Cliente A da Injection: revisar orçamento, sexta"*. Ela tem que aparecer no app;
    - numa conversa do repositório: *"o que tenho hoje na Legion?"*. Tem que bater com a tela Hoje;
    - conclua a tarefa no app. O Claude não pode mais listá-la.
18. **Etapa 2:**
    - crie no Trello um card de teste atribuído a você;
    - no dia seguinte ele tem que estar na Caixa;
    - "Sincronizar agora" duas vezes: continua um item só.

### Segurança
19. **A chave antiga do Supabase** (a que foi colada no chat no dia 04) tem que sair, **nesta ordem**:
    1. Crie outra chave secreta chamada `claude-ambiente` e me avise.
    2. Eu abro o formulário seguro para você salvá-la no ambiente `central-projetos`, sem passar pela conversa.
    3. Só depois apague a chave antiga (Project Settings → API Keys).
    - Se apagar antes, as conversas do repositório perdem o acesso à base até salvar a nova.

## Depois, sem pressa
- **Plano B do login** ("Esqueci a senha", código por e-mail):
  - Supabase → Authentication → URL Configuration:
    - Site URL `https://SEU_ENDERECO`;
    - Redirect URL `https://SEU_ENDERECO/auth/confirmar`;
  - em Emails → **Magic link**, use o modelo que está no PR #2.
- **Clientes da IQuattro:** me diga quais são, para eu cadastrar e para os quadros do Trello poderem apontar para eles.

## O que o Claude faz quando você avisar
- Liga o seu login como dono (passo 12).
- Aponta o PR #3 para a `main` depois que o #2 entrar.
- Libera o endereço da Vercel na rede do ambiente (passo 15).
- Abre o formulário seguro da chave nova (passo 19).
- Marca as etapas como prontas depois dos testes de aceite.
