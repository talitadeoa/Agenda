import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("auth/login", "routes/auth/login.tsx"),
  route("auth/callback", "routes/auth/callback.tsx"),
  route("auth/migrar", "routes/auth/migrar.tsx"),
  layout("routes/agenda-shell.tsx", [
    route(":date", "routes/Agenda.tsx"),
    route("paginas", "routes/pages.tsx"),
    route("paginas/:pageId", "routes/page-detail.tsx"),
    route("projetos", "routes/projects.tsx"),
    route("projetos/:projectId", "routes/project-detail.tsx"),
  ]),
  route("estatisticas", "routes/estatisticas.tsx"),
  route("lunacoes", "routes/lunacoes.tsx"),
  route("painel", "routes/painel.tsx"),
  route("painel-v1", "routes/painel-v1.tsx"),
  route("painel-v2", "routes/painel-v2.tsx"),
  route("laboratorio", "routes/laboratorio.tsx"),
  route("*", "routes/404.tsx"),
] satisfies RouteConfig;
