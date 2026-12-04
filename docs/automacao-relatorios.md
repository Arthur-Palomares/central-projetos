# Automação de relatórios → Central de Projetos

Como a automação do Claude grava os relatórios semanais (HTML e PDF) na aba **Relatórios** do protótipo.

- **Artifact:** Central de Projetos (privado). Slug `945f3663-2873-417a-a66e-ae05363593c2`.
- **Coleção:** `relatorios`, um documento por cliente e por semana.
- **Id do documento:** `rel_<projetoId>_<clienteId ou "geral">_<segunda-feira AAAA-MM-DD>`.
  - Exemplo: `rel_injection_injection-a_2026-11-30`.
  - Projetos: `iquattro`, `dominit`, `injection`, `legion`.
  - Clientes: `injection-a`, `injection-b` e os que forem criados pelo app.

## Passos da automação

1. **Gerar os arquivos.** Crie o relatório em HTML (ex.: um artifact do Claude) e o PDF (arquivo local).
2. **Subir o PDF.** Use a ferramenta `upload_asset` do artifact acima com o arquivo `.pdf`. Ela devolve um `opaque_id`.
3. **Ler o documento.** Use `db_get` em `relatorios/<id>`. Se ele já existir, guarde a `version`.
4. **Gravar.** Use `db_write` com `op: "merge"`:
   - Documento novo: sem `ifVersion`.
   - Documento existente: com `ifVersion` igual à `version` lida no passo 3.
   - Como o `merge` substitui o array `anexos` inteiro, mande nele os anexos que já existiam mais os novos.

```json
{
  "projetoId": "injection",
  "clienteId": "injection-a",
  "semana": "2026-11-30",
  "investimento": "R$ 1.250",
  "resultados": "48 leads",
  "custo": "R$ 26,04",
  "feito": "Pausei 3 anúncios com CPL alto\nSubi 2 criativos novos",
  "proxima": "Testar público de lookalike\nAjustar orçamento da campanha X",
  "resumo": "Texto curto que o Assistente usa para resumir",
  "status": "rascunho",
  "anexos": [
    {"tipo": "pdf", "nome": "Relatório 30/11 – Cliente A.pdf", "assetId": "<opaque_id do upload_asset>", "origem": "automacao", "criadoEm": "2026-12-04T12:00:00Z"},
    {"tipo": "html", "nome": "Relatório 30/11 – Cliente A (web)", "url": "https://claude.ai/artifact/…", "origem": "automacao", "criadoEm": "2026-12-04T12:00:00Z"}
  ]
}
```

## Regras dos campos

- **Anexo PDF:** abre pelo `assetId`.
- **Anexo HTML:** precisa de uma `url` que comece com `https://`. A página não carrega HTML enviado como arquivo, só por link.
- **`feito` e `proxima`:** um item por linha. São esses textos que o "Copiar texto", usado para mandar no WhatsApp, junta.
- **`status`:** a automação grava `"rascunho"`. Quem marca como "enviado" é você, no app.
