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
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="text-xl">
            {title}
          </DialogTitle>
          {description ? (
            <DialogDescription className="text-base">
              {description}
            </DialogDescription>
          ) : null}
        </DialogHeader>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={working}
            className="brutal-btn min-h-12 px-5 text-base disabled:opacity-50 sm:text-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => void handleConfirm()}
            className={cn(
              "min-h-12 rounded-full px-5 text-base font-semibold text-white transition-colors disabled:opacity-50 sm:text-sm",
              danger ? "bg-[#B42318] hover:bg-[#971B12]" : "bg-[#123640]"
            )}
          >
            {working ? "Đang xử lý" : confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
