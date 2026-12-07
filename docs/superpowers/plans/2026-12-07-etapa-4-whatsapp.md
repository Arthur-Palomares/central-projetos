# Etapa 4: WhatsApp (só leitura)

*Plano de 07/12/2026. Aguardando o ok do Arthur.*

## O que o Arthur decidiu
- Topa o risco do caminho não oficial, **só leitura**.
- Número: o pessoal. Entram 4 contatos e o grupo "Tráfego iQuattro". Os números **não** vão para o repositório: a lista fica no Supabase.
- O nome do contato serve para ligar o número à pessoa certa na Central.
- Conta do Google Cloud criada: projeto `central-projetos-517018`.

## Como a ponte funciona

```
Celular (WhatsApp pessoal)
   │  aparelho conectado (QR)
   ▼
VM grátis do Google Cloud (e2-micro, us-central1)
   ├─ whatsapp-bridge (verygoodplugins/whatsapp-mcp, só a parte em Go)
   │     guarda tudo num SQLite local, sem sair da VM
   │     webhook ──► 127.0.0.1:8769
   └─ ponte da Central (código deste repositório, pasta ponte/)
         recebe o webhook, manda para a Vercel só texto e dados básicos
         pulso a cada 5 min
   ▼
Vercel: /api/whatsapp (token próprio da ponte)
   confere a lista permitida no Supabase e grava só as conversas liberadas
   ▼
Supabase ──► app (Ajustes → WhatsApp, Hoje, Retornos) e Claude (Conector e rotina da manhã)
```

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
- [ ] `whatsapp_conversas`: id do chat, nome, grupo ou contato, liberada (sim/não), projeto, cliente, pessoa, última mensagem.
- [ ] `mensagens_whatsapp`: id da mensagem, conversa, de mim (sim/não), autor (nome), texto, tipo, enviada em. Única por id: receber de novo não duplica.
- [ ] `ponte_status`: último pulso, conectada ao WhatsApp (sim/não), versão.
- [ ] Mesma regra das outras tabelas: cliente de um projeto não entra em conversa de outro.
- [ ] Limpeza automática das mensagens com mais de 90 dias.

### T2. Recebimento na Vercel
- [ ] `POST /api/whatsapp`: confere o token da ponte, descarta conversa não liberada, grava sem duplicar.
- [ ] `POST /api/whatsapp/conversas`: atualiza a lista de conversas (só nome e id).
- [ ] `POST /api/whatsapp/pulso`: registra que a ponte está viva e conectada.
- [ ] Testes com mensagens de exemplo (contato, grupo, minha, mídia, repetida, não liberada).

### T3. Retornos automáticos
- [ ] **Sem resposta:** a última mensagem da conversa é de outra pessoa e passou de X horas (proposta: **4 horas**, ajustável). Vira retorno "sem resposta" e some sozinho quando você responde.
- [ ] **Prometido** ("vou ver e te aviso", "amanhã te mando"): detectado pela rotina da manhã. Vai para a **caixa** como sugestão de retorno, com prazo; você aceita ou descarta.

### T4. Conector, script e rotina da manhã
- [ ] Ferramenta `ler_whatsapp` (por projeto, conversa ou pessoa, desde uma data) e comando `whatsapp` no script.
- [ ] Rotina da manhã: lê as mensagens novas e manda pedidos para a caixa (`origem: whatsapp`), com o link da conversa e quem pediu. Nunca responde ninguém.
- [ ] O resumo do dia mostra "sem resposta" e se a ponte caiu.

### T5. App
- [ ] **Ajustes → WhatsApp:** situação da ponte, lista de conversas com liberar/bloquear, projeto, cliente e pessoa.
- [ ] **Aviso no Hoje** quando a ponte fica mais de 30 minutos sem pulso ou desconectada, com o que fazer.
- [ ] Sugestões da caixa com origem WhatsApp mostram o trecho da mensagem.

### T6. VM e instalação
- [ ] Script `ponte/instalar.sh`: instala Go e Node, compila o bridge na versão fixa, instala a ponte, cria os serviços (systemd) que reiniciam sozinhos e 1 GB de swap.
- [ ] Passo a passo para o Arthur criar a VM e colar um comando só.
- [ ] Teste de quanto de memória o bridge usa na e2-micro (1 GB).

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

## Perguntas para o Arthur
1. **Sem resposta:** 4 horas está bom? Conta fim de semana e noite, ou só horário comercial?
2. **Dos 4 contatos:** a ponte vai mostrar os nomes. Confirmo com você de qual projeto é cada um depois que você ler o QR. Pode ser assim?
3. **Guarda de 90 dias** para o texto das mensagens: ok?
