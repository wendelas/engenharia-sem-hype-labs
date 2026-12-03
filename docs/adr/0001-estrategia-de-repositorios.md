# ADR 0001 — Estratégia de repositórios e branches

- **Status:** proposta
- **Data:** 2026-12-03

## Contexto

Os labs da série Engenharia sem Hype precisam de um lugar para experimentar (rascunhos, resultados brutos, testes que ainda não funcionam) e de um lugar público, estável, para os leitores reproduzirem os artigos.

A ideia inicial era ter um repositório privado e um público, com cada teste em uma branch separada que nunca seria unida à `main`.

## Decisão

1. **Dois repositórios independentes, sem espelhamento de histórico.**
   - `engenharia-sem-hype-labs` (público): código dos labs, testes, CI, benchmark. Só entra conteúdo pronto para leitores.
   - `engenharia-sem-hype-studio` (privado): rascunhos de artigos, resultados brutos de benchmark, notas, experimentos que ainda não funcionam.
   - Código sai do privado para o público por **pull request** (cópia revisada dos arquivos), nunca por push do histórico privado.
2. **Um laboratório por pasta** (`labs/01-...`, `labs/02-...`). A parte 2 da série é uma pasta nova, não uma branch.
3. **Variantes de experimento são configuração** (`src/variants.ts`), no mesmo código.
4. **Branches são curtas**: uma por mudança, abertas como PR e unidas à `main` em dias.
5. **Tags congelam o estado publicado**: `lab-01-v1.0` aponta exatamente para o código citado no artigo.

## Por que não branches de teste que nunca voltam para a `main`

- **Benchmark justo exige variantes na mesma execução.** O protocolo alterna variantes na mesma rodada, sobre o mesmo corpus e o mesmo índice, para reduzir o viés temporal. Com cada variante em uma branch, a comparação vira execuções separadas em momentos diferentes.
- **Correções se multiplicam.** Um bug no tokenizador precisaria de cherry-pick em cada branch. Branches de vida longa divergem e apodrecem.
- **O leitor não encontra.** O GitHub mostra a `main`; branches escondidas viram código órfão.
- **CI e dependências duplicados.** Cada branch precisa da sua própria manutenção.

## Por que dois repositórios em vez de um privado espelhado

Espelhar um repositório privado para um público arrisca expor no histórico algo que nunca deveria sair: um rascunho, um número sem contexto, um dado copiado sem querer. Repositórios independentes tornam a publicação um ato explícito e revisado.

## Consequências

- Publicar exige um PR do privado para o público (cópia de arquivos). É um passo a mais, de propósito.
- O privado pode ser bagunçado; o público, não.
- Os artigos citam tags, não branches.
