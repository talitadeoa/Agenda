import { LunationsView } from "~/components/LunationsView";
import {
  StandaloneFeatureProviders,
  StandaloneShell,
  useStandaloneBack,
} from "./StandaloneShell";

export function meta() {
  return [
    { title: "Agenda - Lunações" },
    {
      name: "description",
      content: "Luas novas e cheias do ano com seus signos e manifestações",
    },
  ];
}

export default function LunacoesRoute() {
  const handleBack = useStandaloneBack();

  return (
    <StandaloneFeatureProviders>
      <StandaloneShell>
        <LunationsView onBack={handleBack} />
      </StandaloneShell>
    </StandaloneFeatureProviders>
  );
}
