#!/usr/bin/env python3
"""Ponte do WhatsApp da Central (etapa 4). Só leitura.

Roda na VM do Google Cloud ao lado do whatsapp-bridge (verygoodplugins/whatsapp-mcp).
A cada minuto:
  1. lê o banco local do bridge (somente leitura): conversas e mensagens;
  2. manda para a Central a lista de conversas (só id e nome);
  3. pergunta à Central quais conversas estão liberadas;
  4. manda as mensagens novas SÓ dessas conversas (até 30 dias para trás);
  5. a cada 5 minutos, um pulso dizendo se o WhatsApp está conectado.

Não envia mensagem no WhatsApp: não há código para isso aqui. O token da ponte só serve
para entregar dados à Central; a chave do Supabase nunca fica nesta máquina.

Só usa a biblioteca padrão do Python (sem pip).
Configuração em /etc/central-ponte.env (veja instalar.sh).
"""

from __future__ import annotations

import json
import os
import re
import sqlite3
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

VERSAO = "ponte 1"
DIAS_HISTORICO = 30
LOTE = 200
INTERVALO = 60
INTERVALO_PULSO = 300
INTERVALO_CONVERSAS = 600

JID_OK = re.compile(r"^[0-9A-Za-z._:-]+@(s\.whatsapp\.net|g\.us|lid)$")


def log(msg: str) -> None:
    print(f"{datetime.now().strftime('%Y-%m-%d %H:%M:%S')} {msg}", flush=True)


# ------------------------------------------------------------------ leitura do bridge


def abrir_ro(caminho: str) -> sqlite3.Connection:
    """Abre o SQLite só para leitura (o bridge continua escrevendo normalmente)."""
    con = sqlite3.connect(f"file:{caminho}?mode=ro", uri=True, timeout=10)
    con.row_factory = sqlite3.Row
    return con


def colunas(con: sqlite3.Connection, tabela: str) -> set[str]:
    return {r["name"] for r in con.execute(f"PRAGMA table_info({tabela})")}


def ler_data(v) -> datetime | None:
    """Datas do bridge: texto ISO (com ou sem fuso, às vezes com nanossegundos) ou unix."""
    if v is None:
        return None
    if isinstance(v, (int, float)):
        n = float(v)
        if n > 1e12:
            n /= 1000
        return datetime.fromtimestamp(n, tz=timezone.utc)
    s = str(v).strip().replace("T", " ")
    m = re.match(r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})(\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?", s)
    if not m:
        return None
    base, frac, fuso = m.group(1), (m.group(2) or "")[:7], m.group(3) or "+00:00"
    if fuso == "Z":
        fuso = "+00:00"
    elif re.match(r"^[+-]\d{4}$", fuso):
        fuso = fuso[:3] + ":" + fuso[3:]
    try:
        return datetime.fromisoformat(f"{base}{frac}{fuso}").astimezone(timezone.utc)
    except ValueError:
        return None


def nomes_contatos(caminho_sessao: str) -> dict[str, str]:
    """Nome de cada contato pelo número (agenda, depois perfil). Lê só a tabela de contatos."""
    if not os.path.exists(caminho_sessao):
        return {}
    try:
        con = abrir_ro(caminho_sessao)
        try:
            cols = colunas(con, "whatsmeow_contacts")
            if "their_jid" not in cols:
                return {}
            campos = [c for c in ("full_name", "first_name", "push_name", "business_name") if c in cols]
            r: dict[str, str] = {}
            for linha in con.execute(f"SELECT their_jid, {', '.join(campos)} FROM whatsmeow_contacts"):
                nome = next((linha[c] for c in campos if linha[c] and str(linha[c]).strip()), None)
                if nome:
                    r[str(linha["their_jid"]).split("@")[0]] = str(nome).strip()
            return r
        finally:
            con.close()
    except sqlite3.Error as e:
        log(f"aviso: não li os contatos: {e}")
        return {}


def ler_conversas(con: sqlite3.Connection, contatos: dict[str, str]) -> list[dict]:
    cols = colunas(con, "chats")
    tem_nome = "name" in cols
    r = []
    for linha in con.execute(f"SELECT jid{', name' if tem_nome else ''} FROM chats"):
        jid = str(linha["jid"])
        if not JID_OK.match(jid) or jid.startswith("status@"):
            continue
        nome = (linha["name"] if tem_nome else None) or contatos.get(jid.split("@")[0])
        if nome and re.fullmatch(r"\+?\d{6,}", str(nome).strip()):
            nome = contatos.get(jid.split("@")[0]) or nome
        r.append({"jid": jid, "nome": (str(nome).strip() if nome else None)})
    return r


def ler_mensagens(con: sqlite3.Connection, jid: str, depois_de: int, contatos: dict[str, str], agora: datetime) -> tuple[list[dict], int]:
    """Mensagens da conversa com rowid > depois_de, das últimas 30 dias. Devolve (lista, maior rowid lido)."""
    cols = colunas(con, "messages")
    tem_tipo = "media_type" in cols
    tem_nome = "sender_name" in cols
    corte = agora - timedelta(days=DIAS_HISTORICO)
    sql = (
        "SELECT rowid AS rid, id, sender, content, timestamp, is_from_me"
        f"{', media_type' if tem_tipo else ''}{', sender_name' if tem_nome else ''} "
        "FROM messages WHERE chat_jid = ? AND rowid > ? ORDER BY rowid LIMIT ?"
    )
    maior = depois_de
    r = []
    for linha in con.execute(sql, (jid, depois_de, LOTE)):
        maior = max(maior, int(linha["rid"]))
        quando = ler_data(linha["timestamp"])
        if not quando or quando < corte:
            continue
        de_mim = bool(linha["is_from_me"])
        remetente = str(linha["sender"] or "").split("@")[0]
        autor = None
        if not de_mim:
            autor = (linha["sender_name"] if tem_nome else None) or contatos.get(remetente) or (remetente or None)
        r.append({
            "jid": jid,
            "mensagem_id": str(linha["id"]),
            "de_mim": de_mim,
            "autor": autor,
            "texto": linha["content"] or None,
            "tipo": (linha["media_type"] if tem_tipo else None) or "",
            "enviada_em": quando.isoformat().replace("+00:00", "Z"),
        })
    return r, maior


# ------------------------------------------------------------------ Central


class Central:
    def __init__(self, url: str, token: str, abrir=urllib.request.urlopen):
        self.url = url.rstrip("/")
        self.token = token
        self.abrir = abrir

    def pedir(self, metodo: str, acao: str, corpo: dict | None = None) -> dict:
        dados = json.dumps(corpo).encode() if corpo is not None else None
        req = urllib.request.Request(
            f"{self.url}/api/whatsapp/{acao}",
            data=dados,
            method=metodo,
            headers={"Authorization": f"Bearer {self.token}", "Content-Type": "application/json", "User-Agent": "central-ponte"},
        )
        try:
            with self.abrir(req, timeout=30) as resp:
                return json.loads(resp.read().decode() or "{}")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise RuntimeError("a Central respondeu 404: confira o endereço e o token (PONTE_WHATSAPP_TOKEN na Vercel)") from None
            raise RuntimeError(f"a Central respondeu {e.code}: {e.read().decode()[:300]}") from None

    def liberadas(self) -> list[str]:
        return list(self.pedir("GET", "liberadas").get("jids", []))

    def conversas(self, lista: list[dict]) -> dict:
        return self.pedir("POST", "conversas", {"conversas": lista})

    def mensagens(self, lista: list[dict]) -> dict:
        return self.pedir("POST", "mensagens", {"mensagens": lista})

    def pulso(self, conectado: bool, detalhe: dict) -> dict:
        return self.pedir("POST", "pulso", {"conectado": conectado, "versao": VERSAO, "detalhe": detalhe})


# ------------------------------------------------------------------ ciclo


def ler_estado(caminho: str) -> dict:
    try:
        with open(caminho) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"cursores": {}}


def salvar_estado(caminho: str, estado: dict) -> None:
    tmp = caminho + ".tmp"
    with open(tmp, "w") as f:
        json.dump(estado, f)
    os.replace(tmp, caminho)


def whatsapp_conectado(porta: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{porta}/api/health", timeout=5) as r:
            return r.status == 200
    except Exception:
        return False


def ciclo(central: Central, pasta: str, estado: dict, contatos: dict[str, str], agora: datetime, mandar_conversas: bool) -> dict:
    """Um ciclo: conversas (de vez em quando), liberadas e mensagens novas. Devolve contagens."""
    con = abrir_ro(os.path.join(pasta, "messages.db"))
    try:
        if mandar_conversas:
            lista = ler_conversas(con, contatos)
            for i in range(0, len(lista), 1000):
                central.conversas(lista[i:i + 1000])
        liberadas = central.liberadas()
        cursores = estado.setdefault("cursores", {})
        # Conversa que deixou de ser liberada perde o cursor: se voltar, começa dos 30 dias.
        for jid in list(cursores):
            if jid not in liberadas:
                del cursores[jid]
        enviadas = 0
        for jid in liberadas:
            while True:
                lote, maior = ler_mensagens(con, jid, int(cursores.get(jid, 0)), contatos, agora)
                if lote:
                    central.mensagens(lote)
                    enviadas += len(lote)
                if maior == int(cursores.get(jid, 0)):
                    break
                cursores[jid] = maior
        return {"liberadas": len(liberadas), "enviadas": enviadas}
    finally:
        con.close()


def config() -> dict:
    url = os.environ.get("CENTRAL_URL", "").strip()
    token = os.environ.get("PONTE_TOKEN", "").strip()
    if not url.startswith("https://") or len(token) < 32:
        sys.exit("Falta CENTRAL_URL (https://...) ou PONTE_TOKEN (32+ caracteres) em /etc/central-ponte.env.")
    return {
        "url": url,
        "token": token,
        "pasta": os.environ.get("BRIDGE_STORE", "/opt/central-ponte/whatsapp-mcp/whatsapp-bridge/store"),
        "porta": int(os.environ.get("WHATSAPP_BRIDGE_PORT", "8080")),
        "estado": os.environ.get("PONTE_ESTADO", "/var/lib/central-ponte/estado.json"),
    }


def main() -> None:
    c = config()
    central = Central(c["url"], c["token"])
    estado = ler_estado(c["estado"])
    ultimo_pulso = 0.0
    ultimas_conversas = 0.0
    log(f"{VERSAO} no ar. Central: {c['url']}")
    while True:
        inicio = time.time()
        detalhe: dict = {}
        try:
            if not os.path.exists(os.path.join(c["pasta"], "messages.db")):
                raise RuntimeError("o bridge ainda não criou o banco: leia o QR (sudo central-qr)")
            contatos = nomes_contatos(os.path.join(c["pasta"], "whatsapp.db"))
            mandar = inicio - ultimas_conversas >= INTERVALO_CONVERSAS
            detalhe = ciclo(central, c["pasta"], estado, contatos, datetime.now(timezone.utc), mandar)
            if mandar:
                ultimas_conversas = inicio
            salvar_estado(c["estado"], estado)
            if detalhe["enviadas"]:
                log(f"{detalhe['enviadas']} mensagens entregues")
        except Exception as e:  # segue no próximo ciclo
            detalhe = {"erro": str(e)[:300]}
            log(f"erro: {e}")
        if inicio - ultimo_pulso >= INTERVALO_PULSO:
            try:
                central.pulso(whatsapp_conectado(c["porta"]), detalhe)
                ultimo_pulso = inicio
            except Exception as e:
                log(f"pulso falhou: {e}")
        time.sleep(max(5, INTERVALO - (time.time() - inicio)))


if __name__ == "__main__":
    main()
