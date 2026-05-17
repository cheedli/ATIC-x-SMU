import { AgentTabBase, type AgentRunController } from "./AgentTabBase";

export function MonitoringTab({
  companyName,
  controller,
}: {
  companyName: string;
  controller: AgentRunController;
}) {
  return <AgentTabBase companyName={companyName} controller={controller} />;
}
