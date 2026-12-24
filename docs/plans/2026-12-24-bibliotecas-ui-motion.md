# UI liquid glass premium — bibliotecas e plano de testes

Status: plano de experimentação (nenhuma lib instalada ainda). Bancada criada
na rota `/laboratorio` (`app/routes/laboratorio.tsx` + `app/components/UiLabView/`
+ `app/styles/ui-lab.css`) para comparar os efeitos em claro/escuro. Complementa
[DESIGN.md](../DESIGN.md) (tokens, vidro, movimento 150–320ms) e
[ARCHITECTURE.md](../ARCHITECTURE.md) (fronteiras de camada).

## 1. Objetivo

A Agenda já é um app de vidro: `data-surface="glass"` no `<html>`, receita em
`app/styles/glass.css`, 8 temas e tokens em `app/styles/themes.css`. O que
buscamos nestas bibliotecas não é "mais animação", é a camada **liquid glass
premium**: superfície transparente com refração/borda curva, brilho especular
na borda, rim em gradiente, profundidade e microinterações que fazem o vidro
parecer físico (estilo Apple), sem virar landing page nem pesar no Capacitor.

Cada teste entra isolado numa superfície/controle, com tokens do tema,
claro/escuro, desktop/mobile (1024px), `prefers-reduced-motion` e
`prefers-reduced-transparency`, e só é mantido se o ganho visual justificar o
custo de bundle/GPU/adaptação.

## 2. Links analisados

| # | Biblioteca | Link | O que traz de liquid glass / premium |
|---|---|---|---|
| 1 | React Bits | https://reactbits.dev | **Glass Surface** (liquid glass estilo Apple que dobra/desfoca/ilumina o que está atrás, "em qualquer browser e qualquer forma"), **Specular Button** (botão de vidro com brilho na borda que segue o cursor), **Glass Icons** (ícones de vidro líquido), **Glare Hover**, **Fluid Glass**, **Spotlight Card**, **Border Glow** |
| 2 | Aceternity UI | https://ui.aceternity.com | **Liquid Glass** (superfície que refrata o fundo com borda curva, franja de cor e fallback fosco), **Glare Card**, **Spotlight**. Blocos de landing (aurora/beams/3D) não interessam |
| 3 | Cult UI | https://www.cult-ui.com | Família **Halo**: **Halo Card / Halo Button / Halo Input / Halo Segmented** (borda em gradiente animada + preenchimento fosco + rim no focus-within + estado de loading). Também **Distorted Glass**, **Edge Blur**, **Fluted Glass**, **Metal Button** |
| 4 | Libraries.dev | https://libraries.dev | **MetalFx** (liquid metal WebGL2 para botão/badge/texto; brilha mais em tema escuro), **Border Beam** (luz correndo na borda), **Gooey** |
| 5 | Animate UI | https://animate-ui.com | **Liquid Button** (preenche a cor de baixo pra cima no hover), **Blur** e **Effect** (entradas com foco suave). Não é refração de vidro "de verdade" |
| 6 | Motion Primitives | https://motion-primitives.com | Não tem componente de glass; é kit de microinterações/transições (usar só se quiser movimento depois) |

### Links salvos (todos verificados, 200)

**Páginas principais**
- React Bits — https://reactbits.dev
- Aceternity UI — https://ui.aceternity.com
- Motion Primitives — https://motion-primitives.com
- Cult UI — https://www.cult-ui.com
- Animate UI — https://animate-ui.com
- Libraries.dev — https://libraries.dev

**Componentes de liquid glass / vidro premium**
- React Bits Glass Surface — https://www.reactbits.dev/components/glass-surface
- React Bits Specular Button — https://www.reactbits.dev/components/specular-button
- React Bits Glass Icons — https://www.reactbits.dev/components/glass-icons
- React Bits Glare Hover — https://www.reactbits.dev/animations/glare-hover
- React Bits Border Glow — https://www.reactbits.dev/components/border-glow
- React Bits Fluid Glass — https://www.reactbits.dev/components/fluid-glass
- Aceternity Liquid Glass — https://ui.aceternity.com/components/liquid-glass
- Aceternity Glare Card — https://ui.aceternity.com/components/glare-card
- Cult UI Halo Card — https://www.cult-ui.com/docs/components/halo-card
- Cult UI Halo Button — https://www.cult-ui.com/docs/components/halo-button
- Cult UI Halo Input — https://www.cult-ui.com/docs/components/halo-input
- Cult UI Halo Segmented — https://www.cult-ui.com/docs/components/halo-segmented
- Cult UI Distorted Glass — https://www.cult-ui.com/docs/components/distorted-glass
- Cult UI Edge Blur — https://www.cult-ui.com/docs/components/edge-blur
- Cult UI Fluted Glass — https://www.cult-ui.com/docs/components/fluted-glass
- Cult UI Metal Button — https://www.cult-ui.com/docs/components/metal-button
- Libraries.dev Metal (metal-fx) — https://libraries.dev/metal
- Libraries.dev Border Beam — https://libraries.dev/beam
- Libraries.dev Gooey — https://libraries.dev/gooey
- Animate UI Liquid Button — https://animate-ui.com/docs/primitives/animate-ui/liquid-button
- Animate UI Blur — https://animate-ui.com/docs/primitives/animate-ui/blur
- Animate UI Effect — https://animate-ui.com/docs/primitives/animate-ui/effect

### Realidade técnica (importante para decidir)

- **React Bits `GlassSurface`** é o candidato mais direto ao pedido: promete
  refração em qualquer browser e qualquer forma (não depende do filtro SVG
  exclusivo do Chromium). Precisa validar no WKWebView do iOS (Capacitor) e no
  Android WebView antes de espalhar.
- **Aceternity `Liquid Glass`** usa filtro SVG como `backdrop-filter`, que só
  refrata em Chromium (Chrome/Edge/Arc); Safari e Firefox caem no vidro fosco.
  No app iOS (WKWebView) provavelmente fica só o fallback — bom para desktop
  Chrome, limitado no mobile.
- **Cult UI Halo** é o mais próximo de um "design system de vidro premium"
  para controles reais (card, botão, input, segmented), mas é shadcn/Base UI:
  usa classes e dependências que a Agenda não tem. Copiar o CSS/estrutura e
  adaptar aos nossos tokens costuma ser mais barato que instalar shadcn.
- **Libraries.dev `MetalFx`** é WebGL2 (precisa de um único exemplo por tela,
  funciona melhor no escuro, não serve em lista/densidade); **Border Beam** é
  pacote isolado e leve.
- **Quase todas** assumem Tailwind com paleta padrão + `motion` (Framer
  Motion). Adaptar = trocar por `var(--color-theme-*)`, escopar vidro em
  `[data-surface="glass"]`, respeitar `prefers-reduced-motion` e
  `prefers-reduced-transparency`, não passar de 320ms em UI, alvos ≥44px no
  mobile.
- `backdrop-filter` já é usado no app inteiro; empilhar refração + blur em
  muitas superfícies degrada FPS no mobile. Escolher **poucas superfícies
  herói** (ex.: modal, sheet, FAB, nav, botão primário) em vez de trocar todos
  os cards.
- **Cuidado com o vidro existente**: temas claros pedem borda branca forte;
  temas escuros usam cinza-azulado. Qualquer brilho/rim novo precisa derivar
  dos tokens (`--color-theme-*`, `--glass-*`), sem branco/hex fixo fora de
  blocos de token.

## 3. Onde cada uma pode render na Agenda

| Alvo no app | Componente candidato | Lib | Ganho esperado | Risco / esforço |
|---|---|---|---|---|
| `UIButton` (`app/shared/ui/Button.tsx`) | **Specular Button** (brilho na borda segue o cursor) ou Halo Button | React Bits / Cult UI | Botão primário parece vidro lapidado, com destaque na borda sem mudar a forma | Baixo–médio. Precisa fallback sem hover (touch), foco visível intacto e variantes `secondary/ghost/danger` |
| Cards do Painel (`app/routes/painel/PanelSection.tsx`) | **Glass Surface** (refração/realce) leve ou Halo Card (rim gradiente) | React Bits / Cult UI | Profundidade e brilho de borda nos cartões principais do `/painel` | Médio. Custo de GPU em 7 cards; testar só em 1–2 cartões primeiro e medir no mobile |
| Modais / dialogs (`app/shared/ui/Dialog.tsx`) | **Glass Surface** (refração) ou Liquid Glass (Chromium) | React Bits / Aceternity | Modal com cara de vidro real, borda curva e brilho; hoje é vidro fosco "reto" | Médio–alto. Um `UIDialog` compartilhado por muitos fluxos, z-index 80, foco e Escape precisam continuar iguais |
| Sheet mobile / FAB / topbar (`app/layouts/mobile/`) | **Glass Surface** ou **Edge Blur** (blur progressivo sob topbar) | React Bits / Cult UI | Chrome do mobile mais premium, conteúdo desfocando ao rolar sob a topbar | Baixo–médio. Topbar já tem `backdrop-filter`; Edge Blur pode dar o fade nas bordas |
| Navegação (`VerticalNav` / `MobileDrawer`) | **Glass Icons** (ícones de vidro líquido) | React Bits | Ícones da barra com refração/brilho ao passar o cursor | Médio. Muitos ícones = muitos filtros; testar em 1 ícone ativo ou no FAB |
| Segmented / alternadores (`Lista \| Time blocking`, abas) | **Halo Segmented** (trilho fosco + thumb deslizante) | Cult UI | Alternador com cara de controle de vidro físico | Baixo. Adaptar tokens e manter `aria-selected`/teclado |
| Inputs (`app/shared/ui/Input.tsx`, `Textarea.tsx`) | **Halo Input** (borda em gradiente + fosco) | Cult UI | Campo de vidro com foco luminoso | Baixo–médio. Cuidado com 16px no mobile e contraste dos 8 temas |
| CTA único (ex.: FAB ou ação "Nova tarefa") | **MetalFx** liquid metal | Libraries.dev | Brilho metálico de destaque num ponto só | Baixo (teste), mas WebGL2 + um exemplo só; pode destoar do restante do vidro |
| Time blocking (bloco atual/selecionado) | **Border Beam** ou rim em gradiente | Libraries.dev / Cult UI | Borda viva discreta no bloco da hora atual | Baixo |
| Loading / estados vazios | **Gooey** / orb | Libraries.dev | Transição líquida em loaders pontuais | Baixo; o app quase não tem espera longa |
| Cabeçalhos / divisores com scroll | **Distorted Glass** (SVG noise) ou **Edge Blur** | Cult UI | Transição de vidro distorcido sob header | Médio. SVG filter é barato, mas precisa medir em Safari/iOS |

## 4. Decisão pendente: abordagem

1. **Copiar/adaptar CSS e markup (recomendado para começar)**
   - Zero dependência nova (ou só `motion` se o componente exigir).
   - Pega os componentes de React Bits/Cult UI, troca classes por tokens e
     escopa em `[data-surface="glass"]`.
   - Prós: controle total do peso no Capacitor e dos 8 temas. Contras: trabalho
     manual de adaptação e de manter.
2. **Instalar a stack das libs (`motion` + shadcn/Base UI)**
   - Destrava Cult UI Halo/Animate UI/Aceternity direto.
   - Prós: componentes completos. Contras: dependência grande, shadcn/Base UI
     novos no projeto, cada componente ainda precisa de ajuste de tokens.
3. **Pacote npm isolado (Libraries.dev)**
   - `metal-fx`/`border-beam`: rápidos de testar, sem Tailwind/shadcn.
   - Contras: efeitos específicos (metal/borda), não cobrem superficie de vidro.

Sugestão: começar pelo **React Bits `GlassSurface` + `Specular Button`** (são
o coração do "liquid glass" pedido) e pelo **Halo Card/Button** adaptado ao
nosso CSS, sem instalar `motion`/shadcn. Só instalar stack se a adaptação
manual se mostrar lenta demais.

## 5. Fases de teste (uma mudança por vez)

Cada fase = commit pequeno, testado em `npm run dev`, claro e escuro, desktop
e 1024px, e fechado com `npm run validate` se aprovado.

### Fase 1 — Botão e superfície (o "Apple-like" mais visível)
- [ ] **Teste 1.1 — `Specular Button` adaptado ao `UIButton`**: borda de vidro
      com brilho que segue o cursor na variante `primary`; no touch vira brilho
      estático discreto. Critério: foco visível, press e disabled preservados;
      `secondary/ghost/danger` intactos.
- [ ] **Teste 1.2 — `GlassSurface` num modal ou sheet**: aplicar num único
      diálogo (ex.: `TimeBlockingTaskDialog` ou `UIDialog` em uma rota) e
      comparar com o vidro atual em Chrome/Safari/iOS. Critério: refração
      perceptível, texto legível nos 8 temas, sem perda de FPS no mobile,
      fallback fosco aceitável.
- [ ] **Teste 1.3 — Halo Card num cartão do Painel**: rim em gradiente +
      superfície fosca em 1–2 cartões (ex.: saudação ou tarefas do dia).
      Critério: não compete com o conteúdo; dark e light convencem.

### Fase 2 — Controles de vidro
- [ ] **Teste 2.1 — Halo Segmented** no alternador `Lista | Time blocking`
      ou nas abas de Estatísticas. Critério: teclado, `aria-selected`, alvo
      44px no mobile.
- [ ] **Teste 2.2 — Halo Input** em `UIInput` (um campo primeiro). Critério:
      contraste e foco nos 8 temas, sem zoom no iOS (16px).
- [ ] **Teste 2.3 — Edge Blur / Distorted Glass** sob a topbar mobile ou
      header desktop ao rolar. Critério: custo de composição aceitável no
      WebView.

### Fase 3 — Brilho pontual
- [ ] **Teste 3.1 — Border Beam** no bloco atual do Time blocking
      (`app/components/TimeBlockingView/TimeBlockingView.tsx`). Critério:
      leitura preservada, reduced-motion desliga.
- [ ] **Teste 3.2 — Glass Icons** em 1–2 ícones da navegação ou no FAB.
      Critério: não polui a barra e não pesa em todos os ícones.
- [ ] **Teste 3.3 — MetalFx** num CTA único (ou descartar por destoar).
- [ ] **Teste 3.4 — Liquid Button** (Animate UI) só como comparação no
      hover do primário.

### Fase 4 — Fechamento
- [ ] Registrar a receita de vidro escolhida em `docs/DESIGN.md` (novos
      tokens de rim/brilho se virarem padrão) e atualizar este plano com o
      que foi aprovado/descartado.
- [ ] Rodar `npm run validate`; conferir bundle e FPS no mobile.

## 6. Guardrails (não negociáveis)

- Cores só por `var(--color-theme-*)` / utilitários `theme-*` / `--glass-*`;
  nunca hex ou branco fixo da lib fora de bloco de token.
- Regra de vidro nova escopada em `[data-surface="glass"]` e sem leak.
- `prefers-reduced-motion: reduce` desliga animação (estado final mantido);
  `prefers-reduced-transparency: reduce` troca vidro por superfície opaca.
- Sem farejar GPU: refração/WebGL só em superfícies herói, com fallback fosco
  que já seja bonito sozinho (Safari/Firefox/WebView antigo).
- Mobile: alvo ≥44px, sem gesto roubado (`touch-action` x/y), testar em
  aparelho real via Capacitor se possível.
- Componentes adaptados moram em `app/shared/ui/` (primitives) ou no
  componente da feature, seguindo `check:arch`; nada de shadcn inteiro só por
  causa de um card.
- Nenhuma dependência global sem decisão explícita; medir bundle
  (`npm run build`) antes/depois.

## 7. Ordem sugerida (se for testar hoje)

1. `GlassSurface` no modal de tarefa do Time blocking (o teste que responde
   "é isso ou não é").
2. `Specular Button` no `UIButton` primário (impacto em todo o app).
3. Halo Card em 1 cartão do Painel (rim de gradiente + fosco).
4. Halo Segmented no `Lista | Time blocking`.
5. Só depois: Border Beam, Glass Icons, MetalFx e Edge Blur.

## 8. Decisões

- **Direção visual: fosco e discreto.** Nada de refração forte, WebGL ou
  espelho chamativo no uso diário; o vidro fica próximo do atual, com borda
  especular sutil, rim suave e brilho controlado.
- **Todos os links salvos** em §2 (principais + componentes de vidro).
- Consequência prática: `GlassSurface` (canvas, ~4,4k linhas) e
  `SpecularButton` original (shader WebGL, ~511 linhas) entram só como
  referência de efeito; a implementação será uma adaptação leve em CSS/tokens
  (rim especular + brilho de borda) para caber no Capacitor e no "discreto".
- Testes aprovados um a um no navegador com `npm run dev`, sobre uma
  superfície/controle por vez; nada global sem aprovação.

## 9. Perguntas em aberto

- Confirmar o primeiro teste: rim especular sutil no `UIButton` primário
  (global, baixo risco) ou `Halo Card` em um cartão do Painel?
- Alguma superfície específica que você já quer priorizar (modal, sheet
  mobile, barra de navegação, cartão do painel)?
