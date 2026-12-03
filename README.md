# Engenharia sem Hype — Labs

Laboratórios reproduzíveis dos artigos da série **Engenharia sem Hype**. Cada laboratório acompanha um artigo, roda na sua máquina e traz testes e benchmark para você conferir as afirmações em vez de acreditar nelas.

| Lab | Artigo | Estado |
| --- | --- | --- |
| [`01-busca-por-intencao`](labs/01-busca-por-intencao) | Antes da query: busca por intenção com Node.js e MongoDB Search | Em validação |
| [`02-vector-search-voyage`](labs/02-vector-search-voyage) | Vector Search com Automated Embedding (Voyage AI) | Planejado |

## Regras do repositório

1. **Só dados sintéticos.** Nenhum dado real de pessoa, empresa ou cliente. E-mails usam `example.invalid`.
2. **Nenhum código de empregador ou cliente.** Os labs são reimplementações independentes de ideias, escritas do zero.
3. **Número sem contexto não entra.** Todo resultado de benchmark publica junto o manifesto: versões, hardware, tamanho do corpus, rodadas. Resultados ficam em `results/`, fora do Git; os publicados vão para o artigo com o manifesto.
4. **A `main` sempre funciona.** CI verde é condição para merge.
5. **Variantes são configuração, não branches.** Veja a [ADR 0001](docs/adr/0001-estrategia-de-repositorios.md).

## Começando (Windows 11 + PowerShell)

Requisitos: Docker Desktop, Node.js 22+ e Git.

```powershell
# Na pasta onde você guarda projetos
git clone https://github.com/<usuario>/engenharia-sem-hype-labs.git
Set-Location engenharia-sem-hype-labs
Copy-Item .env.example .env
docker compose up -d
npm install
npm test
```

Depois, siga o README de cada laboratório.

## Licença

A definir antes de tornar o repositório público.
