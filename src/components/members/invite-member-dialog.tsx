"use client";

import { useState } from "react";
import { UserPlus, Mail, AlertCircle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import type { TripMember } from "@/lib/types/database";

interface InviteMemberDialogProps {
  tripId: string;
  onInvited: () => void;
  children: React.ReactNode;
}

export function InviteMemberDialog({
  tripId,
  onInvited,
  children,
}: InviteMemberDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TripMember["role"]>("viewer");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleInvite() {
    if (!email.trim()) {
      setError("Vui lòng nhập địa chỉ email.");
      return;
    }

    setLoading(true);
    setError(null);

    const supabase = createClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", email.trim().toLowerCase())
      .single();

    if (profileError || !profile) {
      setError("Không tìm thấy người dùng với email này.");
      setLoading(false);
      return;
    }

    const { data: existing } = await supabase
      .from("trip_members")
      .select("id")
      .eq("trip_id", tripId)
      .eq("user_id", profile.id)
      .single();

    if (existing) {
      setError("Người dùng này đã là thành viên.");
      setLoading(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("trip_members")
      .insert({
        trip_id: tripId,
        user_id: profile.id,
        role,
      });

    if (insertError) {
      setError("Mời thành viên thất bại. Vui lòng thử lại.");
      setLoading(false);
      return;
    }

    setEmail("");
    setRole("viewer");
    setError(null);
    setLoading(false);
    setOpen(false);
    onInvited();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger nativeButton={false} render={<div />}>{children}</DialogTrigger>
      <DialogContent
        className="brutal-card border-[3px] border-black rounded-none sm:max-w-md p-0 ring-0"
        showCloseButton={false}
      >
        <DialogHeader className="border-b-[3px] border-black bg-[#60A5FA] p-3 sm:p-4">
          <DialogTitle className="brutal-heading text-xl flex items-center gap-2">
            <UserPlus className="size-5" strokeWidth={2.5} />
            MỜI THÀNH VIÊN
          </DialogTitle>
          <DialogDescription className="text-black/70 font-medium">
            Thêm thành viên qua địa chỉ email.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 p-3 sm:p-4">
          <div>
            <label className="block text-xs font-black uppercase mb-1.5">
              Địa chỉ email
            </label>
            <div className="relative">
              <Mail
                className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-500"
                strokeWidth={2.5}
              />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="thanhvien@email.com"
                className="brutal-input w-full h-10 pl-10 pr-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black uppercase mb-1.5">
              Vai trò
            </label>
            <Select value={role} onValueChange={(val) => val && setRole(val as TripMember["role"])}>
              <SelectTrigger className="brutal-input w-full h-10 text-sm font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Biên tập - Có thể chỉnh sửa</SelectItem>
                <SelectItem value="viewer">Xem - Chỉ có thể xem</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border-2 border-red-400 p-3 text-sm text-red-700 font-bold">
              <AlertCircle className="size-4 shrink-0" strokeWidth={2.5} />
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleInvite}
              disabled={loading}
              className="brutal-btn-blue flex-1 h-10 px-4 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2.5} />
              ) : (
                <UserPlus className="size-4" strokeWidth={2.5} />
              )}
              {loading ? "ĐANG MỜI..." : "MỜI"}
            </button>
            <button
              onClick={() => setOpen(false)}
              className="brutal-btn-dark h-10 px-4 text-sm"
            >
              HỦY
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
