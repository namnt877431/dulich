import { Navbar } from "@/components/layout/navbar";
import { TripTitleProvider } from "@/components/trips/trip-title-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <TripTitleProvider>
      <div className="min-h-screen bg-white/30">
        <Navbar />
        <main className="mx-auto max-w-7xl px-2 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </TripTitleProvider>
  );
}
