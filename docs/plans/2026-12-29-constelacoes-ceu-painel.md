# Constelações no céu do painel

Status: implementado.

## Problema

A arte do cartão de saudação em `/painel` já tinha estrelas decorativas,
estrelas cadentes e sol/lua com rota real, mas o céu noturno não mostrava as
constelações que realmente estão acima do horizonte.

## Decisões

| Decisão | Por quê |
|---|---|
| Janela **leste** (N → L → S, azimute 0°–180°) | O zodíaco nasce a leste; mostra Touro, Gêmeos, Câncer, Leão, Virgem etc. inteiros ao longo da noite. A janela sul (L → S → O) valoriza constelações austrais, mas perde os signos que passam pelo zênite/norte de Natal. |
| Observador de **Natal/RN** (lat -5.7945, lon -35.211) | Posição real aproximada para o usuário; calculada offline com `astronomy-engine`, sem nova dependência nem rede. |
| Só constelações **inteiras** dentro da janela | Evita meias constelações cortadas nas bordas; quem está saindo/entrando esmaece suavemente perto do limite. |
| Sem nomes/rótulos na arte | Mantém o desenho limpo; a identificação vem do formato real das constelações e das estrelas de magnitude. |
| Só visível em `data-time="night"` | Período noturno do app (19h–5h); de dia/entardecer a camada fica com opacidade 0. |
| Catálogo curado embarcado | 56 constelações (os 12 signos + constelações reconhecíveis) e estrelas de campo até magnitude 4.2, derivadas do d3-celestial (BSD-3-Clause) em `app/api/constellationCatalog.ts`. |
| Paleta própria da arte | Linhas e estrelas usam tokens `--panel-art-constellation-*`, sem depender do tema claro/escuro. |

## Arquitetura

- `app/api/constellationCatalog.ts`: dados compactos em coordenadas
  equatoriais J2000 (índices globais para estrelas e correntes de linhas).
- `app/api/constellations.ts`: `computePanelConstellationSky` converte o
  catálogo para altitude/azimute no observador de Natal, com cache por minuto.
- `app/routes/painel/panelGreetingConstellations.ts`:
  `projectPanelConstellationSky` projeta a janela leste no domo do viewBox,
  filtra constelações inteiras, calcula fade de borda e raio/opacidade das
  estrelas por magnitude.
- `app/routes/painel/PanelGreetingArt.tsx`: calcula o céu com `useMemo` a
  partir de `now` e desenha linhas e estrelas entre o gradiente do céu e as
  estrelas decorativas.
- `app/styles/painel.css`: camada escondida fora de `night`, transição de
  opacidade e desligamento em `prefers-reduced-motion`.

## Projeção

Domo com compressão perto do zênite:

- `x = largura/2 + ((largura - 20)/2) * (Δaz/90) * cos(alt)`
- `y = 127 - 117 * alt/90`
- Constelação só entra se todos os vértices tiverem `alt > 2.5°` e
  `|Δaz| < 90°`; opacidade faz `smoothstep` nos 5° de margem da borda.
- Estrelas de vértice: `r = clamp(1.85 - 0.22·mag, 0.8, 2.25)`.
- Estrelas de campo: `r = clamp(1.4 - 0.23·mag, 0.35, 1.45)`, opacidade
  `clamp(0.72 - 0.12·mag, 0.2, 0.72)`.

## Limitações

- A posição é aproximada (sem refração/paralaxe/precessão fina), adequada à
  ilustração decorativa; a projeção é artística, não uma carta celeste.
- A lua continua usando o observador padrão de São Paulo no serviço lunar;
  alinhar a lua a Natal fica para uma mudança separada, se desejado.
- O catálogo não é gerado em tempo de build; a proveniência e a licença estão
  no cabeçalho de `app/api/constellationCatalog.ts`.
