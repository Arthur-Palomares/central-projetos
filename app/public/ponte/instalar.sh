#!/usr/bin/env bash
# Instala a ponte do WhatsApp da Central numa VM Debian 12 (e2-micro do Google Cloud).
# Uso (no SSH da VM):  curl -fsSL https://SEU-APP/ponte/instalar.sh | sudo bash -s -- https://SEU-APP
#
# O que faz (pode rodar de novo: só atualiza):
#   1. swap de 2 GB (a e2-micro tem 1 GB de memória);
#   2. Go e ferramentas de compilação;
#   3. baixa o whatsapp-mcp (verygoodplugins) numa versão fixa e compila SÓ o bridge;
#      o servidor MCP em Python, que permitiria enviar mensagens pelo Claude, não é instalado;
#   4. instala a ponte da Central (ponte.py, só biblioteca padrão do Python);
#   5. cria o token da ponte (fica em /etc/central-ponte.env) e dois serviços que
#      reiniciam sozinhos;
#   6. comandos: sudo central-qr (ler o QR), sudo central-token (ver o token), central-status.
# Nada abre porta para a internet: o bridge escuta só em 127.0.0.1.
set -euo pipefail

URL="${1:-}"
COMMIT="26c695714eac2e0227b0dfd29a218edd0cf68e5b"
REPO="https://github.com/verygoodplugins/whatsapp-mcp.git"
BASE="/opt/central-ponte"
STORE="$BASE/whatsapp-mcp/whatsapp-bridge/store"

if [[ $EUID -ne 0 ]]; then echo "Rode com sudo." >&2; exit 1; fi
if [[ ! "$URL" =~ ^https://[a-zA-Z0-9.-]+$ ]]; then
  echo "Diga o endereço do app da Central, por exemplo: ... | sudo bash -s -- https://central-xxxx.vercel.app" >&2
  exit 1
fi

passo() { echo; echo "==> $*"; }

passo "Swap de 2 GB"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

passo "Pacotes do sistema"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq git build-essential python3 ca-certificates curl openssl >/dev/null

passo "Go"
GO_VER="$(curl -fsSL 'https://go.dev/VERSION?m=text' | head -1)"
if [[ ! -x /usr/local/go/bin/go ]] || [[ "$(/usr/local/go/bin/go version | awk '{print $3}')" != "$GO_VER" ]]; then
  curl -fsSL "https://go.dev/dl/${GO_VER}.linux-amd64.tar.gz" -o /tmp/go.tgz
  rm -rf /usr/local/go && tar -C /usr/local -xzf /tmp/go.tgz && rm /tmp/go.tgz
fi
/usr/local/go/bin/go version

passo "Usuário da ponte"
id ponte >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin ponte
mkdir -p "$BASE/bin"
chown ponte:ponte "$BASE"

passo "whatsapp-mcp na versão ${COMMIT:0:7} (só o bridge)"
if [[ ! -d "$BASE/whatsapp-mcp/.git" ]]; then
  sudo -u ponte git clone -q "$REPO" "$BASE/whatsapp-mcp"
fi
sudo -u ponte git -C "$BASE/whatsapp-mcp" fetch -q origin
sudo -u ponte git -C "$BASE/whatsapp-mcp" checkout -q "$COMMIT"
echo "Compilando (pode levar uns 10 minutos na e2-micro)..."
sudo -u ponte env HOME="$BASE" GOPATH="$BASE/go" GOFLAGS=-mod=mod CGO_ENABLED=1 GOMAXPROCS=1 \
  bash -c "cd '$BASE/whatsapp-mcp/whatsapp-bridge' && /usr/local/go/bin/go build -o '$BASE/bin/whatsapp-bridge' ."
mkdir -p "$STORE" && chown ponte:ponte "$STORE" && chmod 700 "$STORE"

passo "Ponte da Central"
curl -fsSL "$URL/ponte/ponte.py" -o "$BASE/bin/ponte.py"
python3 -m py_compile "$BASE/bin/ponte.py"
chmod 755 "$BASE/bin/ponte.py"

if [[ ! -f /etc/central-ponte.env ]]; then
  TOKEN="$(openssl rand -hex 32)"
  umask 077
  cat > /etc/central-ponte.env <<ENV
CENTRAL_URL=$URL
PONTE_TOKEN=$TOKEN
BRIDGE_STORE=$STORE
WHATSAPP_BRIDGE_PORT=8080
PONTE_ESTADO=/var/lib/central-ponte/estado.json
ENV
  umask 022
else
  sed -i "s|^CENTRAL_URL=.*|CENTRAL_URL=$URL|" /etc/central-ponte.env
fi
chmod 600 /etc/central-ponte.env

passo "Serviços"
cat > /etc/systemd/system/central-whatsapp-bridge.service <<UNIT
[Unit]
Description=WhatsApp bridge (só leitura, para a Central)
After=network-online.target
Wants=network-online.target

[Service]
User=ponte
WorkingDirectory=$BASE/whatsapp-mcp/whatsapp-bridge
Environment=WEBHOOK_ENABLED=false
Environment=WHATSAPP_AUTO_DOWNLOAD_MEDIA=false
Environment=WHATSAPP_BRIDGE_PORT=8080
ExecStart=$BASE/bin/whatsapp-bridge
Restart=always
RestartSec=10
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/central-ponte.service <<UNIT
[Unit]
Description=Ponte do WhatsApp para a Central (só leitura)
After=central-whatsapp-bridge.service network-online.target
Wants=network-online.target

[Service]
User=ponte
EnvironmentFile=/etc/central-ponte.env
StateDirectory=central-ponte
ExecStart=/usr/bin/python3 $BASE/bin/ponte.py
Restart=always
RestartSec=30
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/lib/central-ponte
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

cat > /usr/local/bin/central-qr <<'QR'
#!/usr/bin/env bash
# Mostra o QR do WhatsApp: celular → WhatsApp → Aparelhos conectados → Conectar aparelho.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Rode com sudo: sudo central-qr" >&2; exit 1; }
systemctl stop central-whatsapp-bridge
echo "Leia o QR abaixo no celular. Quando aparecer que conectou, aperte Ctrl+C."
cd /opt/central-ponte/whatsapp-mcp/whatsapp-bridge
sudo -u ponte env WEBHOOK_ENABLED=false WHATSAPP_AUTO_DOWNLOAD_MEDIA=false WHATSAPP_BRIDGE_PORT=8080 /opt/central-ponte/bin/whatsapp-bridge || true
systemctl start central-whatsapp-bridge
echo "Pronto: a ponte volta a rodar sozinha."
QR
cat > /usr/local/bin/central-token <<'TK'
#!/usr/bin/env bash
[[ $EUID -eq 0 ]] || { echo "Rode com sudo: sudo central-token" >&2; exit 1; }
grep '^PONTE_TOKEN=' /etc/central-ponte.env | cut -d= -f2
TK
cat > /usr/local/bin/central-status <<'ST'
#!/usr/bin/env bash
systemctl --no-pager --lines=0 status central-whatsapp-bridge central-ponte | grep -E '●|Active'
echo; journalctl -u central-ponte -n 10 --no-pager
ST
chmod 755 /usr/local/bin/central-qr /usr/local/bin/central-token /usr/local/bin/central-status

systemctl daemon-reload
systemctl enable -q central-whatsapp-bridge central-ponte
systemctl restart central-ponte
if [[ -f "$STORE/whatsapp.db" ]]; then systemctl restart central-whatsapp-bridge; fi

echo
echo "================================================================"
echo "Instalado."
echo
echo "1. Na Vercel (projeto central → Settings → Environment Variables), crie"
echo "   PONTE_WHATSAPP_TOKEN com este valor e faça um Redeploy:"
echo
echo "   $(grep '^PONTE_TOKEN=' /etc/central-ponte.env | cut -d= -f2)"
echo
echo "2. Leia o QR:  sudo central-qr"
echo "3. Para ver se está rodando:  central-status"
echo "================================================================"
