"""Testes da ponte (python3 -m unittest discover -s ponte). Banco falso no formato do bridge."""
import importlib.util
import os
import sqlite3
import tempfile
import unittest
from datetime import datetime, timezone

AQUI = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ponte", os.path.join(AQUI, "..", "app", "public", "ponte", "ponte.py"))
ponte = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ponte)

AGORA = datetime(2026, 12, 8, 15, 0, tzinfo=timezone.utc)
RICE = "5500000000001@s.whatsapp.net"
GRUPO = "120363000000000001@g.us"
OUTRO = "5500000000099@s.whatsapp.net"


class CentralFalsa:
    def __init__(self, liberadas):
        self._liberadas = liberadas
        self.conversas_recebidas = []
        self.mensagens_recebidas = []
        self.falhar = False

    def liberadas(self):
        return list(self._liberadas)

    def conversas(self, lista):
        self.conversas_recebidas += lista
        return {"ok": True}

    def mensagens(self, lista):
        if self.falhar:
            raise RuntimeError("fora do ar")
        self.mensagens_recebidas += lista
        return {"ok": True}


def criar_banco(pasta):
    con = sqlite3.connect(os.path.join(pasta, "messages.db"))
    con.executescript("""
        CREATE TABLE chats (jid TEXT PRIMARY KEY, name TEXT, last_message_time TIMESTAMP);
        CREATE TABLE messages (id TEXT, chat_jid TEXT, sender TEXT, content TEXT, timestamp TIMESTAMP,
          is_from_me BOOLEAN, media_type TEXT, filename TEXT, url TEXT, PRIMARY KEY (id, chat_jid));
    """)
    con.executemany("INSERT INTO chats VALUES (?, ?, ?)", [
        (RICE, "Rice", "2026-12-08 10:00:00+00:00"),
        (GRUPO, "Tráfego iQuattro", "2026-12-08 11:00:00+00:00"),
        (OUTRO, "5500000000099", "2026-12-08 11:00:00+00:00"),
        ("status@broadcast", "status", None),
    ])
    con.executemany("INSERT INTO messages (id, chat_jid, sender, content, timestamp, is_from_me, media_type) VALUES (?,?,?,?,?,?,?)", [
        ("r-velha", RICE, "5500000000001", "muito antiga", "2026-10-01 10:00:00+00:00", 0, ""),
        ("r1", RICE, "5500000000001", "Sobe a campanha?", "2026-12-08 10:00:00.123456789-03:00", 0, ""),
        ("r2", RICE, "5500000000000", "Subo hoje", "2026-12-08 13:30:00+00:00", 1, ""),
        ("g1", GRUPO, "5500000000007", "", "2026-12-08 11:00:00+00:00", 0, "audio"),
        ("o1", OUTRO, "5500000000099", "segredo de outra conversa", "2026-12-08 11:00:00+00:00", 0, ""),
    ])
    con.commit()
    con.close()
    s = sqlite3.connect(os.path.join(pasta, "whatsapp.db"))
    s.executescript("""
        CREATE TABLE whatsmeow_contacts (our_jid TEXT, their_jid TEXT, first_name TEXT, full_name TEXT, push_name TEXT, business_name TEXT);
        INSERT INTO whatsmeow_contacts VALUES ('eu', '5500000000007@s.whatsapp.net', NULL, 'Gustavo IQ', 'Gu', NULL);
        INSERT INTO whatsmeow_contacts VALUES ('eu', '5500000000099@s.whatsapp.net', NULL, NULL, 'Fulano', NULL);
    """)
    s.commit()
    s.close()


class TestPonte(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        criar_banco(self.tmp.name)
        self.contatos = ponte.nomes_contatos(os.path.join(self.tmp.name, "whatsapp.db"))

    def tearDown(self):
        self.tmp.cleanup()

    def test_datas(self):
        self.assertEqual(ponte.ler_data("2026-12-08 10:00:00.123456789-03:00").isoformat(), "2026-12-08T13:00:00.123456+00:00")
        self.assertEqual(ponte.ler_data("2026-12-08T10:00:00Z").hour, 10)
        self.assertEqual(ponte.ler_data(1765190400).year, 2025)
        self.assertIsNone(ponte.ler_data("ontem"))

    def test_conversas_so_id_e_nome(self):
        c = CentralFalsa([])
        ponte.ciclo(c, self.tmp.name, {}, self.contatos, AGORA, True)
        jids = {x["jid"]: x["nome"] for x in c.conversas_recebidas}
        self.assertEqual(set(jids), {RICE, GRUPO, OUTRO})
        self.assertEqual(jids[OUTRO], "Fulano")  # nome que era só o número vira o do contato
        self.assertEqual(set(c.conversas_recebidas[0]), {"jid", "nome"})
        self.assertEqual(c.mensagens_recebidas, [])

    def test_so_liberadas_e_sem_repetir(self):
        c = CentralFalsa([RICE, GRUPO])
        estado = {}
        r = ponte.ciclo(c, self.tmp.name, estado, self.contatos, AGORA, False)
        self.assertEqual(r, {"liberadas": 2, "enviadas": 3})
        ids = [m["mensagem_id"] for m in c.mensagens_recebidas]
        self.assertEqual(sorted(ids), ["g1", "r1", "r2"])  # sem a de outubro e sem a da conversa bloqueada
        self.assertNotIn("segredo", str(c.mensagens_recebidas))
        g = next(m for m in c.mensagens_recebidas if m["mensagem_id"] == "g1")
        self.assertEqual((g["autor"], g["tipo"], g["texto"]), ("Gustavo IQ", "audio", None))
        r1 = next(m for m in c.mensagens_recebidas if m["mensagem_id"] == "r1")
        self.assertEqual(r1["enviada_em"], "2026-12-08T13:00:00.123456Z")
        r2 = next(m for m in c.mensagens_recebidas if m["mensagem_id"] == "r2")
        self.assertTrue(r2["de_mim"])
        self.assertIsNone(r2["autor"])
        # Segundo ciclo: nada novo.
        r = ponte.ciclo(c, self.tmp.name, estado, self.contatos, AGORA, False)
        self.assertEqual(r["enviadas"], 0)

    def test_falha_na_central_nao_perde_mensagem(self):
        c = CentralFalsa([RICE])
        c.falhar = True
        estado = {}
        with self.assertRaises(RuntimeError):
            ponte.ciclo(c, self.tmp.name, estado, self.contatos, AGORA, False)
        self.assertEqual(estado.get("cursores", {}).get(RICE, 0), 0)
        c.falhar = False
        r = ponte.ciclo(c, self.tmp.name, estado, self.contatos, AGORA, False)
        self.assertEqual(r["enviadas"], 2)

    def test_bloqueada_perde_cursor(self):
        c = CentralFalsa([RICE])
        estado = {}
        ponte.ciclo(c, self.tmp.name, estado, self.contatos, AGORA, False)
        c._liberadas = []
        ponte.ciclo(c, self.tmp.name, estado, self.contatos, AGORA, False)
        self.assertNotIn(RICE, estado["cursores"])

    def test_sem_codigo_de_envio(self):
        with open(os.path.join(AQUI, "..", "app", "public", "ponte", "ponte.py")) as f:
            fonte = f.read()
        self.assertNotIn("/api/send", fonte)


if __name__ == "__main__":
    unittest.main()
