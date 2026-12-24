import { redirect } from "react-router";

// O painel v2 virou o painel principal em `/painel`; mantém a rota antiga
// redirecionando para não quebrar links e favoritos existentes.
export function clientLoader() {
  return redirect("/painel");
}

export default function PainelV2Route() {
  return null;
}
