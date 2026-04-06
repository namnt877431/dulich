"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type TripTitleContextValue = {
  tripTitle: string | null;
  setTripTitle: (value: string | null) => void;
};

const TripTitleContext = createContext<TripTitleContextValue | null>(null);

export function TripTitleProvider({ children }: { children: ReactNode }) {
  const [tripTitle, setTripTitle] = useState<string | null>(null);
  const value = useMemo(
    () => ({ tripTitle, setTripTitle }),
    [tripTitle]
  );
  return (
    <TripTitleContext.Provider value={value}>
      {children}
    </TripTitleContext.Provider>
  );
}

export function useTripTitle() {
  const ctx = useContext(TripTitleContext);
  if (!ctx) {
    throw new Error("useTripTitle must be used within TripTitleProvider");
  }
  return ctx;
}
