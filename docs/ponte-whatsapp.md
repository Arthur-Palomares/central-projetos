# Ponte do WhatsApp (etapa 4)

A ponte lê o WhatsApp pessoal do Arthur, **só leitura**, e entrega à Central apenas as conversas liberadas em **Ajustes → WhatsApp**. Ela roda numa VM grátis do Google Cloud.

## Como funciona

```
Celular (WhatsApp pessoal)
   │  aparelho conectado (QR)
   ▼
VM e2-micro do Google Cloud (projeto central-projetos-517018)
   ├─ central-whatsapp-bridge: whatsapp-bridge em Go (verygoodplugins/whatsapp-mcp,
   │     commit fixo). Guarda as conversas num SQLite local. Webhook desligado,
   │     API só em 127.0.0.1, sem download de mídia.
   └─ central-ponte: app/public/ponte/ponte.py (Python, sem dependências)
         lê o SQLite do bridge só para leitura, a cada minuto
         manda à Vercel: lista de conversas (só nome e id), mensagens das liberadas, pulso
   ▼
Vercel /api/whatsapp/{liberadas,conversas,mensagens,pulso}, com o token da ponte
   grava no Supabase; confere de novo se a conversa está liberada
   ▼
Supabase ──► app (Ajustes, Hoje, Retornos) e Claude (ler_whatsapp, rotina da manhã)
```

- **Só leitura:** o servidor MCP em Python do whatsapp-mcp (que envia mensagens) não é instalado. A ponte não tem código de envio. A API do bridge só escuta dentro da VM. O firewall não abre porta para a internet.
- **A VM não tem a chave do Supabase.** O token dela (`PONTE_WHATSAPP_TOKEN`) só serve para entregar dados em `/api/whatsapp`.
- **Conversa não liberada:** só nome e id chegam à Central, nunca o texto.
- **Histórico:** até 30 dias para trás quando a conversa é liberada. Mensagens ficam 90 dias na base.
- **Sem resposta:** última mensagem de outra pessoa há mais de 4 horas (noite e fim de semana contam) vira retorno automático, que se resolve sozinho quando o Arthur responde. Grupos começam com o aviso desligado.
- **Ponte caída:** mais de 30 minutos sem pulso, ou WhatsApp desconectado, gera aviso no Hoje.
- Os arquivos de instalação ficam em `app/public/ponte/` porque o repositório é privado e a VM precisa baixá-los. Eles não têm segredo.

## Instalação (o Arthur faz, ~20 minutos)

### 1. Criar a VM
No console do Google Cloud, com o projeto **central-projetos** selecionado:
1. Menu → **Compute Engine** → **VM instances**. Se pedir, clique em **Enable** na API e espere.
2. **Create instance**:
   - **Name:** `central-ponte`
   - **Region:** `us-central1 (Iowa)`; **Zone:** `us-central1-a`
   - **Machine configuration:** série **E2**, tipo **e2-micro** (o único grátis)
   - **OS and storage → Change:** sistema **Debian GNU/Linux**, versão **Debian GNU/Linux 12 (bookworm)**, disco **Standard persistent disk**, tamanho **30 GB** → Select
   - **Networking:** deixe **desmarcados** "Allow HTTP traffic" e "Allow HTTPS traffic"
   - **Data protection:** sem backup (snapshot é cobrado)
3. **Create**. A estimativa de preço no canto aparece com valor, mas a e2-micro em us-central1 com 30 GB standard entra no nível gratuito. O alerta de orçamento de R$ 1 avisa se algo escapar.

### 2. Instalar
Na lista de VMs, clique em **SSH** na linha da `central-ponte` (abre um terminal no navegador) e cole:

```bash
curl -fsSL https://central-iota-five.vercel.app/ponte/instalar.sh | sudo bash -s -- https://central-iota-five.vercel.app
```

Leva uns 15 minutos (a compilação é lenta na e2-micro). No fim aparece o **token da ponte**.

### 3. Token na Vercel
Vercel → projeto **central** → Settings → Environment Variables → **Add**: nome `PONTE_WHATSAPP_TOKEN`, valor = o token que apareceu (Production). Depois Deployments → último → **Redeploy**.
Não cole o token no chat. Para vê-lo de novo: `sudo central-token`.

### 4. Ler o QR
No terminal da VM: `sudo central-qr`. No celular: WhatsApp → **Aparelhos conectados** → Conectar aparelho. Quando conectar, aperte Ctrl+C.

### 5. Liberar as conversas
App → **Ajustes → WhatsApp**. Em uns 10 minutos aparecem as conversas (só os nomes). Para cada uma das 5 combinadas: escolha projeto (e cliente e pessoa, se houver) e marque **Entra na Central**. O Claude confirma com o Arthur os nomes antes.

## Comandos na VM
- `central-status`: situação dos dois serviços e as últimas linhas da ponte.
- `sudo central-qr`: ler o QR de novo (se o WhatsApp desconectar).
- `sudo central-token`: mostra o token.
- Reinstalar ou atualizar: rodar o comando do passo 2 de novo (mantém o token e a sessão do WhatsApp).

## Riscos
- **Banimento:** baixo para só leitura, mas existe (caminho não oficial). Topado pelo Arthur.
- **Desconexão:** celular 14 dias sem internet derruba a conexão. O app avisa; é só `sudo central-qr`.
- **A VM guarda todas as conversas** no SQLite do bridge, sem criptografia. Fica fechada para a internet; o acesso é só pelo SSH do Google.
