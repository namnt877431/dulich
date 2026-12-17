"use client";

import { useState } from "react";
import { inviteMemberAction } from "@/app/actions/members";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { fieldClass, FormField } from "@/components/ui/form-kit";
import type { TripMember } from "@/lib/types/database";

const ROLES: { value: TripMember["role"]; label: string; hint: string }[] = [
  { value: "editor", label: "Biên tập viên", hint: "Sửa được lịch trình, chi phí, đồ cần mang" },
  { value: "viewer", label: "Người xem", hint: "Chỉ xem, và đánh dấu đồ của mình" },
];

interface InviteMemberDialogProps {
  tripId: string;
  onInvited: () => void;
  /** Nút mở hộp thoại */
  children: React.ReactElement;
}

export function InviteMemberDialog({ tripId, onInvited, children }: InviteMemberDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mời thành viên</DialogTitle>
          <DialogDescription>Người được mời cần có tài khoản Du Lịch Zi Zu.</DialogDescription>
        </DialogHeader>
        <InviteForm
          tripId={tripId}
          onDone={() => {
            setOpen(false);
            onInvited();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ tripId, onDone }: { tripId: string; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TripMember["role"]>("viewer");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Nhập email của người bạn muốn mời");
      return;
    }
    setSaving(true);
    const { error: failed } = await inviteMemberAction(tripId, email, role).catch(() => ({
      error: { message: "Không kết nối được máy chủ. Vui lòng thử lại." },
    }));
    setSaving(false);
    if (failed) setError(failed.message);
    else onDone();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <FormField id="invite-email" label="Email" error={error}>
        <input
          id="invite-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          placeholder="thanhvien@email.com"
          aria-invalid={error ? true : undefined}
          className={fieldClass}
        />
      </FormField>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Quyền</legend>
        <div className="space-y-2">
          {ROLES.map((r) => (
            <label
              key={r.value}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-[#123640]/14 bg-white/60 px-4 py-2.5 transition-colors has-checked:border-[#D64C15] has-checked:bg-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#D64C15]"
            >
              <input
                type="radio"
                name="invite-role"
                value={r.value}
                checked={role === r.value}
                onChange={() => setRole(r.value)}
                className="size-5 shrink-0 accent-[#D64C15]"
              />
              <span>
                <span className="block font-semibold">{r.label}</span>
                <span className="block text-sm text-[#123640]/80">{r.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <DialogActions>
        <button
          type="submit"
          disabled={saving}
          className="brutal-btn-lime min-h-12 w-full text-base disabled:opacity-60"
        >
          {saving ? "Đang mời" : "Mời vào chuyến"}
        </button>
      </DialogActions>
    </form>
  );
}
