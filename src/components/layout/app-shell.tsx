import { Navbar } from "@/components/layout/navbar";
import { BayScene } from "@/components/scene/bay-scene";
import { TripTitleProvider } from "@/components/trips/trip-title-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <TripTitleProvider>
      <div className="min-h-screen">
        <BayScene />
        <Navbar />
        <main className="mx-auto max-w-7xl px-3 pb-28 pt-6 md:pb-12 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </TripTitleProvider>
  );
}
