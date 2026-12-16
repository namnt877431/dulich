"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type ConfirmDeleteDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  /** Nút đỏ (mặc định) hoặc style trung tính hơn */
  danger?: boolean;
};

export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Xóa",
  cancelLabel = "Hủy",
  onConfirm,
  danger = true,
}: ConfirmDeleteDialogProps) {
  const [working, setWorking] = useState(false);

  async function handleConfirm() {
    setWorking(true);
    try {
      await Promise.resolve(onConfirm());
      onOpenChange(false);
    } catch {
      // Bố cục mở giữ nguyên; thông báo lỗi ở caller nếu cần
    } finally {
      setWorking(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && working) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={!working}
        className={cn(
          "min-w-0 overflow-x-hidden border border-white/70 brutal-shadow-lg bg-white/70 sm:max-w-md rounded-xl"
        )}
      >
        <DialogHeader>
          <DialogTitle className="brutal-heading text-xl leading-tight">
            {title}
          </DialogTitle>
          {description ? (
            <DialogDescription className="text-sm font-medium text-gray-700 pt-1">
              {description}
            </DialogDescription>
          ) : null}
        </DialogHeader>

        <div className="flex flex-col-reverse gap-2 border-t border-white/70 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={working}
            className="brutal-btn border border-white/70 bg-white/70 px-4 py-2.5 text-sm font-bold disabled:opacity-50 rounded-lg"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => void handleConfirm()}
            className={cn(
              "brutal-btn border border-white/70 px-4 py-2.5 text-sm font-bold disabled:opacity-50 rounded-lg",
              danger ? "bg-red-400 text-[#123640]" : "bg-white/60 text-[#123640]"
            )}
          >
            {working ? "Đang xử lý…" : confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
