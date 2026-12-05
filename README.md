# Central de Projetos

Contexto, decisões e código da Central do Arthur (IQuattro, Dominit, Injection, Legion Elite).

- **Usar a Central:** https://claude.ai/artifact/KKerZnqaLB93BCV9b9Xyww
- **Conversar com o Claude sobre os projetos:** abra uma sessão do Claude Code com este repositório (nuvem, pelo celular ou PC). As instruções estão em [CLAUDE.md](CLAUDE.md).
- **Dados da Central pelo terminal:** `npx tsx scripts/central resumo` (ajuda: `--ajuda`). Na nuvem, use o ambiente `central-projetos`; no PC, preencha `.env` a partir de `.env.example`. Testes: `npm test`.
- **Banco:** `supabase/migrations/` (esquema), `supabase/seed.sql` (dados iniciais), `supabase/testes/` (verificações).
- **Contexto de cada projeto:** [projetos/](projetos/)
- **Especificação (fonte da verdade):** [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md)
- **Etapas de construção:** [docs/ETAPAS.md](docs/ETAPAS.md)
- **Prompt para começar a construção:** [docs/PROMPT-INICIAL.md](docs/PROMPT-INICIAL.md)
- **Outros documentos:** [docs/](docs/)
