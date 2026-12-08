# Lisoflix — Plano do projeto

> Nome: **Lisoflix**. Plataforma: **somente web**, responsiva (funciona bem no celular pelo navegador), sem app nativo.
> Catálogo de todos os filmes e séries disponíveis nos streamings **no Brasil** (nacionais e estrangeiros), usando a API do TMDB.

## Objetivo

Projeto de **portfólio full-stack**. Quem usa de verdade é o **recrutador, o tech lead ou o cliente freelance**, e a pergunta que o projeto responde para eles é: _"essa pessoa entrega qualidade profissional?"_

> **Quando** um recrutador abre o link do meu portfólio, **ele quer** perceber em poucos segundos que eu entrego qualidade profissional, **para** decidir se vale me chamar para uma conversa.

| Quem olha              | O que nota                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| Recrutador não técnico | Primeira impressão visual, rapidez, funcionar bem no celular, link que abre sem instalar nada |
| Tech lead / dev        | README, arquitetura, testes, CI, tratamento de erros, segredos protegidos, Lighthouse         |
| Cliente freelance      | Acabamento, responsividade, sensação de produto pronto                                        |

## Diferencial: o Radar de catálogo

O TMDB informa **onde um título está hoje**, mas **não** informa o que **entrou** ou **saiu** de cada streaming. O Lisoflix tira uma "foto" diária do catálogo dos principais streamings do Brasil, guarda no banco e compara com a foto anterior:

> **"Esta semana na Netflix BR: 14 títulos chegaram, 9 saíram."**

Isso mostra pipeline de dados, tarefa agendada, modelagem de banco, comparação entre fotos, respeito ao limite de requisições e uma API própria.

## Direção criativa: letreiro de cinema

Letreiro de cinema de rua com bilheteria analógica, traduzido para uma interface moderna, sem cara de clone da Netflix.

- **Tipografia:** títulos condensados e altos, como letras de letreiro, com uma fonte de texto neutra e precisa.
- **Cards como ingressos:** borda picotada, canhoto com o selo do streaming, perfuração que se mexe com o mouse.
- **Cor que vem do pôster:** a página de cada título extrai a cor dominante do pôster e tinge a interface com ela.
- **Textura:** granulado de película sutil; modo escuro "sala apagada" como padrão.
- **Radar como painel de aeroporto:** letras de "chegaram / saíram" que giram como num painel de partidas (split-flap).
- **Movimento:** transições entre telas que mantêm o pôster no lugar (View Transitions), respeitando quem desativou movimento no sistema.

## Escopo do MVP

1. **Home:** destaques e fileiras por streaming ("Em alta na Netflix", "Novidades no Prime"…).
2. **Explorar:** grade com rolagem infinita e filtros (streaming, tipo de acesso, filme/série, gênero, ano, nota, ordenação). **Os filtros ficam na URL**, então qualquer busca pode ser compartilhada.
3. **Detalhe:** pôster, trailer, elenco, **onde assistir no Brasil** (assinatura / aluguel / compra / grátis / com anúncios), títulos semelhantes.
4. **Busca** global com espera curta entre teclas (debounce).
5. **Somente Brasil** (decisão de 2026-12-08: sem seletor de país). Interface em **PT e EN**, URLs `/pt/...` e `/en/...`.
6. **Radar:** o que entrou e saiu de cada streaming no Brasil.
7. **Meus streamings:** o visitante marca os serviços que assina e o catálogo inteiro passa a mostrar só o que ele pode assistir. Fica salvo no navegador, sem login.

**Fora do MVP:** contas, listas, avaliações, social, alertas por e-mail.

**Fora do projeto:** app mobile nativo. O Lisoflix é só uma aplicação web.

## Stack

| Camada           | Escolha                                                              | Por quê                                                  |
| ---------------- | -------------------------------------------------------------------- | -------------------------------------------------------- |
| Aplicação web    | Next.js (App Router, Cache Components) + TypeScript                  | Front e back num projeto só; chave protegida no servidor |
| UI               | Tailwind CSS + componentes próprios                                  | Identidade original, sem cara de template                |
| API própria      | Rotas `/api/v1/*` validadas com Zod e documentação OpenAPI           | Design de API com contrato claro                         |
| Banco            | Postgres (Neon) + Drizzle ORM                                        | Fotos diárias do Radar; migrations versionadas           |
| Tarefa agendada  | Vercel Schedules                                                     | Sincronização diária do Radar                            |
| Cache            | `use cache` + `cacheLife`/`cacheTag` + cabeçalhos de CDN             | Rapidez e proteção do limite do TMDB                     |
| Dados no cliente | TanStack Query                                                       | Rolagem infinita e filtros sem recarregar                |
| i18n             | Dicionários próprios (PT/EN) com tipos + `next/root-params`          | Recrutadores de fora                                     |
| Testes           | Vitest + MSW (TMDB simulado) + Playwright (ponta a ponta)            | Testes rodam sem depender da API real                    |
| CI/CD            | GitHub Actions (segredos, lint, tipos, testes, build + E2E) + Vercel | Preview a cada pull request                              |

## Ordem de construção

1. ✅ **Base:** projeto, lint, formatação, CI, camada para falar com o TMDB com tipos e validação, testes com MSW.
2. ✅ **API v1:** `discover`, `search`, `title/:id`, `providers`, `regions`, com cache e documentação OpenAPI.
3. ✅ **Telas principais:** Home, Explorar (filtros na URL, rolagem infinita), Detalhe, Busca.
4. ✅ **Identidade visual (letreiro de cinema):** design system, cards-ingresso, cor do pôster, transições.
5. ✅ **Radar:** schema no banco (Postgres + Drizzle; PGlite local, Neon em produção), tarefa diária, cálculo do que entrou e saiu, tela do painel.
6. ✅ **Meus streamings:** filtro pessoal salvo no navegador (sem conta), atalho "Só os meus streamings" no Explorar e destaque "Você assina" na página do título.
7. ✅ **Acabamento:** carregamento, vazio, erro, acessibilidade (axe sem violações graves), testes ponta a ponta (Playwright, desktop e celular, TMDB simulado), robots e sitemap. Lighthouse local: desktop 93–100; celular 88–100 com CPU calibrada (o limite é a imagem vinda do CDN do TMDB em 4G simulado). PageSpeed Insights em produção: 100 em todas as categorias.
8. ✅ **Vitrine:** README com GIF, diagrama de arquitetura, decisões técnicas, créditos ao TMDB e ao JustWatch.
9. ✅ **Deploy:** Vercel + Neon, coleta diária do Radar agendada na Vercel (primeira coleta em 08/12/2026: 26.952 títulos). No ar em https://lisoflix-qukd.vercel.app

## Riscos

- **O Radar começa vazio:** só tem dado depois de alguns dias de coleta. Por isso entra cedo, para já ter histórico quando o projeto for divulgado.
- **Dados de disponibilidade imperfeitos:** vêm do JustWatch via TMDB e às vezes estão atrasados. Vale um aviso discreto na interface.
- **Limite de requisições do TMDB:** cache agressivo e sincronização do Radar com concorrência controlada.
- **Perfeccionismo:** primeiro funciona, depois a identidade visual, depois o acabamento final.

## Obrigações legais

- **Licença do TMDB:** uso **não comercial**. Exige o logo e o aviso _"This product uses the TMDB API but is not endorsed or certified by TMDB."_
- **JustWatch:** os dados de "onde assistir" exigem crédito visível ao JustWatch.

## Pendências

- [x] Criar conta no TMDB e gerar o **API Read Access Token** (Settings → API → Developer).
- [x] Colocar o token em `.env.local` como `TMDB_READ_ACCESS_TOKEN` (nunca no Git nem no chat).
