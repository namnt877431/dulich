"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createTripAction } from "@/app/actions/trips";
import { TripForm } from "@/components/trips/trip-form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CreateTripDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="brutal-btn-lime flex items-center gap-2 px-6 py-3 text-sm">
        <Plus className="h-5 w-5" strokeWidth={2.5} />
        Tạo chuyến đi mới
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tạo chuyến đi mới</DialogTitle>
        </DialogHeader>
        <TripForm
          submitLabel="Tạo chuyến đi"
          busyLabel="Đang tạo"
          onSubmit={async (values) => {
            const { error } = await createTripAction(values);
            if (error) return error.message;
            setOpen(false);
            router.refresh();
            return null;
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
