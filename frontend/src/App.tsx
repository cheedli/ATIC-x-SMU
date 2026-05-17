import { Routes, Route } from "react-router-dom";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { AppShell } from "@/components/AppShell";
import { PortfolioListPage } from "@/pages/PortfolioListPage";
import { CompanyWorkspacePage } from "@/pages/CompanyWorkspacePage";
import { HakimPage } from "@/pages/HakimPage";
import { RakibPage } from "@/pages/RakibPage";
import { TahirPage } from "@/pages/TahirPage";
import { KhariqPage } from "@/pages/KhariqPage";
import { LighthousePage } from "@/pages/LighthousePage";
import { StressTestPage } from "@/pages/StressTestPage";
import { InboxPage } from "@/pages/InboxPage";
import { AuditPage } from "@/pages/AuditPage";
import { ComparePage } from "@/pages/ComparePage";
import { TrustPage } from "@/pages/TrustPage";
import { PricingPage } from "@/pages/PricingPage";
import { OnboardingPage } from "@/pages/OnboardingPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { CommandBar } from "@/components/command/CommandBar";
import { KeyboardShortcutsPanel } from "@/components/command/KeyboardShortcutsPanel";
import { GlobalShortcuts } from "@/components/command/GlobalShortcuts";
import { GlobalDropOverlay } from "@/components/dropzone/GlobalDropOverlay";
import { WelcomeAnimation } from "@/components/onboarding/WelcomeAnimation";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { HelpFab } from "@/components/command/HelpFab";

export default function App() {
  return (
    <>
      <CommandBar />
      <KeyboardShortcutsPanel />
      <GlobalShortcuts />
      <GlobalDropOverlay />
      <WelcomeAnimation />
      <OnboardingTour />
      <HelpFab />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/app" element={<AppShell />}>
          <Route index element={<PortfolioListPage />} />
          <Route path="company/:name" element={<CompanyWorkspacePage />} />
          <Route path="hakim" element={<HakimPage />} />
          <Route path="rakib" element={<RakibPage />} />
          <Route path="tahir" element={<TahirPage />} />
          <Route path="khariq" element={<KhariqPage />} />
          <Route path="lighthouse" element={<LighthousePage />} />
          <Route path="stress" element={<StressTestPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="trust" element={<TrustPage />} />
        </Route>
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
