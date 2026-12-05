# Central · app

App da Central de Projetos (Next.js, publicado na Vercel com Root Directory `app/`).
As regras de negócio vêm de `../nucleo` (as mesmas do Conector MCP e do `scripts/central`).

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # testes do app
npm run build
```

Variáveis: veja `.env.example`. Para ver as telas sem login, com dados de exemplo em memória,
rode `CENTRAL_DEMO=1 npm run dev` (só no PC; em produção não funciona).
