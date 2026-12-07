# Automação de relatórios → Central de Projetos

Como a automação do Claude grava os relatórios semanais na aba **Relatórios** do app.
Tudo passa pelo **Conector da Central** (servidor MCP `central`). Nada é enviado ao cliente: o relatório fica em **rascunho** até o Arthur revisar e marcar como enviado no app.

## Ferramentas

- `ver_relatorio`:
  - sem argumentos: lista as últimas 4 semanas;
  - com `projeto` (+ `cliente`, + `semana`): mostra um relatório com o texto e os anexos.
- `salvar_relatorio`: cria ou atualiza o relatório da semana. Ele é **um por projeto + cliente + semana**: a semana é a segunda-feira, e qualquer dia dela serve.
  - Campos omitidos não mudam.
  - Relatório já marcado como enviado é recusado: o Arthur volta para rascunho no app antes.

## Passos da automação

A rotina de sexta (etapa 3) está em [rotina-relatorio.md](rotina-relatorio.md): os números vêm de `ver_metricas`, nunca digitados à mão.

1. **Gerar o conteúdo.** Números da semana, o que foi feito e o plano da próxima.
2. **Publicar o HTML** (opcional), por exemplo como um artifact do Claude, e pegar o link `https://`.
3. **Gravar** com `salvar_relatorio`:

```json
{
  "projeto": "injection",
  "cliente": "Cliente A",
  "semana": "2026-11-30",
  "investimento": "R$ 1.250,00",
  "resultados": 48,
  "tipo_resultado": "leads",
  "feito": "Pausei 3 anúncios com CPL alto\nSubi 2 criativos novos",
  "proxima": "Testar público de lookalike\nAjustar orçamento da campanha X",
  "atencao": "O saldo da conta acaba dia 10.",
  "resumo": "Nota interna curta (não vai para o cliente)",
  "anexos": [
    { "tipo": "html", "nome": "Relatório 30/11 – Cliente A (web)", "url": "https://claude.ai/artifact/…" }
  ]
}
```

4. **Conferir** com `ver_relatorio` (mesmo projeto, cliente e semana) e avisar o Arthur que o rascunho está pronto.

## Regras dos campos

- **Números:** aceitam `1250.5`, `"1.250,50"` ou `"R$ 1.250,50"`. Se `custo_por_resultado` faltar, é calculado (investimento ÷ resultados). Se `variacao_pct` faltar, é comparada com o custo da semana anterior.
- **`feito` e `proxima`:** um item por linha. O "Copiar texto" do app junta item a item no formato do WhatsApp.
- **Primeiro relatório da semana:** criado pelo app, ele já vem com o "o que fizemos" igual ao "próxima semana" da semana anterior.
- **Anexos pela automação:** só por link `https://`. O tipo `html` exige link; o `pdf` também, quando vem da automação.
- **PDF como arquivo:** o Arthur anexa no app (vai para o armazenamento privado do Supabase e abre por link temporário). O PDF automático fica para depois da etapa 3.
- **Cliente:** o cliente precisa ser do projeto informado; o servidor recusa cliente de outro projeto.
