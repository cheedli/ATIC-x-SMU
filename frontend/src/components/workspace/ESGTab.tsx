import { AgentTabBase, type AgentRunController } from "./AgentTabBase";

export function ESGTab({
  companyName,
  controller,
}: {
  companyName: string;
  controller: AgentRunController;
}) {
  return <AgentTabBase companyName={companyName} controller={controller} />;
}
