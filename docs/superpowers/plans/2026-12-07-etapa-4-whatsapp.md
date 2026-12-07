# Etapa 4: WhatsApp (só leitura)

*Plano de 07/12/2026. Aprovado em 07/12, com as respostas abaixo.*

## O que o Arthur decidiu
- Topa o risco do caminho não oficial, **só leitura**.
- Número: o pessoal. Entram 4 contatos e o grupo "Tráfego iQuattro". Os números **não** vão para o repositório: a lista fica no Supabase.
- O nome do contato serve para ligar o número à pessoa certa na Central.
- Conta do Google Cloud criada: projeto `central-projetos-517018`.

## Como a ponte funciona

Desenho final em [docs/ponte-whatsapp.md](../../ponte-whatsapp.md). Mudança em relação à primeira versão deste plano: o webhook do bridge não manda nome do contato, não tenta de novo se falhar e não dispara no histórico. Por isso **o webhook fica desligado** e a ponte (Python, sem dependências, `app/public/ponte/ponte.py`) **lê o SQLite do bridge só para leitura**, a cada minuto. Os arquivos de instalação ficam em `app/public/ponte/` porque a VM não acessa o repositório privado.

## Decisões
1. **Só leitura de verdade:**
   - o servidor MCP em Python do whatsapp-mcp **não é instalado**; só o bridge em Go;
   - a API do bridge (que permite enviar) escuta só dentro da VM, com token que nunca sai de lá;
   - a ponte da Central não tem nenhum código de envio;
   - o firewall da VM não abre nenhuma porta para a internet. O acesso é pelo SSH no navegador do Google.
2. **A VM não tem a chave do Supabase.** Ela só tem um token que serve para uma coisa: entregar mensagens em `/api/whatsapp`. Se a VM vazar, ninguém lê nem apaga a Central com ele.
3. **Lista permitida no Supabase**, editável em **Ajustes → WhatsApp**:
   - a ponte manda a lista de conversas que existem (nome e id, **sem conteúdo**), para você marcar quais entram e de qual projeto e cliente são;
   - mensagem de conversa não liberada é descartada na Vercel e nunca chega à base.
4. **Contatos:** o nome do contato (o da sua agenda ou o do perfil) vem junto. Ligo cada conversa à pessoa da Central pelo nome e te pergunto só as que não reconhecer.
5. **Mídia:** desligada nesta etapa (`WHATSAPP_AUTO_DOWNLOAD_MEDIA=false`). Áudio fica para a etapa 6; por enquanto a mensagem aparece como "[áudio]", "[imagem]".
6. **Histórico:** começa no dia em que você ler o QR. Se o WhatsApp mandar histórico na conexão, entram só os últimos 30 dias das conversas liberadas.
7. **Guarda:** mensagens ficam 90 dias na base. Depois disso só ficam as tarefas e retornos que saíram delas.
8. **Versão fixa:** o bridge é instalado numa versão (commit) testada, e só atualiza quando eu testar a nova.

## Tarefas (testes primeiro)

### T1. Base (migração 0008)
- [x] `whatsapp_conversas`: id do chat, nome, grupo ou contato, liberada (sim/não), projeto, cliente, pessoa, última mensagem.
- [x] `mensagens_whatsapp`: id da mensagem, conversa, de mim (sim/não), autor (nome), texto, tipo, enviada em. Única por id: receber de novo não duplica.
- [x] `ponte_whatsapp`: último pulso, conectada ao WhatsApp (sim/não), versão.
- [x] Mesma regra das outras tabelas: cliente de um projeto não entra em conversa de outro.
- [x] Limpeza automática das mensagens com mais de 90 dias.

### T2. Recebimento na Vercel
- [x] `POST /api/whatsapp`: confere o token da ponte, descarta conversa não liberada, grava sem duplicar.
- [x] `POST /api/whatsapp/conversas`: atualiza a lista de conversas (só nome e id).
- [x] `POST /api/whatsapp/pulso`: registra que a ponte está viva e conectada.
- [x] Testes com mensagens de exemplo (contato, grupo, minha, mídia, repetida, não liberada).

### T3. Retornos automáticos
- [x] **Sem resposta:** a última mensagem da conversa é de outra pessoa e passou de X horas (proposta: **4 horas**, ajustável). Vira retorno "sem resposta" e some sozinho quando você responde.
- [x] **Prometido** ("vou ver e te aviso", "amanhã te mando"): detectado pela rotina da manhã. Vai para a **caixa** como sugestão de retorno, com prazo; você aceita ou descarta.

### T4. Conector, script e rotina da manhã
- [x] Ferramenta `ler_whatsapp` (por projeto ou conversa, desde uma data) e comando `whatsapp` no script.
- [x] Rotina da manhã: lê as mensagens novas e manda pedidos para a caixa (`origem: whatsapp`), com o link da conversa e quem pediu. Nunca responde ninguém.
- [x] O resumo do dia mostra "sem resposta" e se a ponte caiu.

### T5. App
- [x] **Ajustes → WhatsApp:** situação da ponte, lista de conversas com liberar/bloquear, projeto, cliente e pessoa.
- [x] **Aviso no Hoje** quando a ponte fica mais de 30 minutos sem pulso ou desconectada, com o que fazer.
- [x] Sugestões da caixa com origem WhatsApp mostram o trecho da mensagem (vai no texto da sugestão, com a referência `wa:<id>`; repetida não entra de novo).

### T6. VM e instalação
- [x] Script `app/public/ponte/instalar.sh`: instala Go e Python, compila o bridge na versão fixa, instala a ponte, cria os serviços (systemd) que reiniciam sozinhos e 2 GB de swap.
- [x] Passo a passo para o Arthur criar a VM e colar um comando só ([docs/ponte-whatsapp.md](../../ponte-whatsapp.md)).
- [ ] Teste de quanto de memória o bridge usa na e2-micro (1 GB): conferir com `central-status` depois da instalação.

## O que só o Arthur faz
1. Criar a VM, com o passo a passo que eu mando (5 minutos).
2. Abrir o SSH no navegador e colar o comando de instalação.
3. Ler o QR no celular: WhatsApp → Aparelhos conectados.
4. Salvar o token da ponte na Vercel. Eu gero; você só cola, sem passar pela conversa.
5. Em Ajustes → WhatsApp, conferir as 5 conversas liberadas e de qual projeto é cada uma.

## Riscos
- **Banimento do número:** baixo para só leitura, mas existe. O WhatsApp não vê diferença entre este aparelho conectado e um WhatsApp Web aberto.
- **Desconexão:** se o celular ficar 14 dias sem internet, a conexão cai. O app avisa e é só ler o QR de novo.
- **A VM guarda todas as conversas no SQLite** (não só as liberadas), sem criptografia. Ela fica fechada para a internet e só você tem acesso pelo Google.
- **Custo:** a e2-micro, o disco de até 30 GB e o tráfego de saída cabem no gratuito. O alerta de R$ 1 avisa se algo escapar.

## Teste de aceite
- Um pedido do Rice no WhatsApp aparece como sugestão na caixa da Legion, com o trecho e o link.
- Uma mensagem do Eduardo sem resposta há mais de 4 horas aparece como "sem resposta" na Dominit e some quando você responde.
- Mensagem de conversa não liberada não aparece em lugar nenhum da Central.
- Desligar a ponte gera o aviso no Hoje em até 30 minutos.

## Respostas do Arthur (07/12)
1. **Sem resposta:** 4 horas, contando noite e fim de semana.
2. **Contatos:** confirmar o projeto de cada um depois de ler o QR, pelos nomes que a ponte mostrar.
3. **Guarda:** 90 dias para o texto das mensagens.
