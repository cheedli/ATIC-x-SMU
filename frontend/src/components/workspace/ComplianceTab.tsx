import { AgentTabBase, type AgentRunController } from "./AgentTabBase";

export function ComplianceTab({
  companyName,
  controller,
}: {
  companyName: string;
  controller: AgentRunController;
}) {
  return <AgentTabBase companyName={companyName} controller={controller} />;
}
