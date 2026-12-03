# Lab 01 — Busca por intenção com Node.js e MongoDB Search

Diretório Aurora: um diretório corporativo fictício em que a mesma caixa de busca recebe códigos, nomes, e-mails, telefones e combinações como `marina engenheira 0420`. O lab planeja a consulta antes de executá-la:

1. **Tokeniza e classifica pelo formato** (`src/query.ts`).
2. **Pre-flight:** pergunta ao índice, com `$searchMeta` e `lowerBound`, onde os termos ambíguos existem (`src/preflight.ts`).
3. **Compõe a query:** AND entre termos, OR entre campos, elegibilidade em `filter` (`src/clauses.ts`, `src/pipelines.ts`).
4. **Ranqueia com contexto** depois de um top-K textual.
5. **Hidrata só os vencedores** e revalida a elegibilidade.

## Rodando (PowerShell, na raiz do repositório)

```powershell
docker compose up -d
npm install
Set-Location labs/01-busca-por-intencao
npm run seed      # corpus sintético
npm run indexes   # cria os índices e espera ficarem consultáveis
npm run dev       # http://localhost:3000/search?q=marina%20plat
```

Teste rápido em outro terminal:

```powershell
Invoke-RestMethod 'http://localhost:3000/search?q=marina%20plat' | ConvertTo-Json -Depth 6
Invoke-RestMethod 'http://localhost:3000/search?q=marina%20plat&variant=direct' | ConvertTo-Json -Depth 6
```

## Checklist de validação contra o mongot

Os testes unitários provam a construção das queries, não que o `mongot` as aceita. Marque cada item rodando de verdade:

- [ ] `npm run indexes` termina com "Índices prontos." (analyzer `icuFolding`, `token`, `autocomplete` e `storedSource` aceitos)
- [ ] `marina plat` traz Marina Souza Lima e **não** traz Marina Costa (perfil oculto)
- [ ] `marnia` (erro interno) traz Marina; `xarina` (erro no prefixo) não traz
- [ ] `F123` traz F1234567 via `autocomplete`
- [ ] `F1234567`, e-mail e telefone completo resolvem via `equals`
- [ ] `+55 (11) 91234-5678` não traz o número igual de outro DDD
- [ ] `laboratorio` traz a unidade LAB, que não tem pessoas
- [ ] `marina zxqv` traz Marina e devolve `termosIgnorados: ["zxqv"]`
- [ ] Variante `planner-total` devolve os mesmos resultados que `planner`

## Variantes

Definidas em `src/variants.ts` e escolhidas por `?variant=` na API ou `--variants` no benchmark.

| Variante | O que muda |
| --- | --- |
| `planner` | Pre-flight com `lowerBound`, top-K 200 (padrão) |
| `planner-total` | Pre-flight com contagem exata |
| `planner-sem-pool` | Sem top-K antes do reranking |
| `direct` | Sem pre-flight: todos os grupos permitidos entram na query |

## Benchmark

```powershell
npm run bench -- --rounds 30 --warmup 3 --variants planner,direct,planner-total
```

Alterna variantes na mesma rodada, descarta o aquecimento e grava `results/bench-<data>.json` com manifesto, resumo por classe (p50/p95/p99, probes) e amostras brutas. Com 3 documentos o resultado só serve para validar o harness; para conclusões, gere um corpus maior e com distribuição realista (nomes comuns e raros).

## Testes

```powershell
npm test
npm run typecheck
```
