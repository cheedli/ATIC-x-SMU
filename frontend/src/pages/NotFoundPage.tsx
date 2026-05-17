import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { WakilWordmark } from "@/components/brand/WakilLogo";

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <div className="pointer-events-none absolute inset-0 grid-parchment opacity-30" />
      <header className="relative border-b border-border bg-background/60 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <Link to="/">
            <WakilWordmark />
          </Link>
        </div>
      </header>
      <main className="relative flex flex-1 items-center justify-center px-6">
        <div className="text-center">
          <div className="label-eyebrow mb-3">404</div>
          <h1 className="font-display text-5xl font-medium">
            <span className="text-gradient-wakil">This page</span> is not in the corpus.
          </h1>
          <p className="mt-3 text-muted-foreground">
            Wakil only operates on documents it can cite. Head back home.
          </p>
          <div className="mt-7 flex items-center justify-center gap-3">
            <Button asChild>
              <Link to="/">
                <ArrowLeft className="h-4 w-4" /> Home
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/app">Open Wakil</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
