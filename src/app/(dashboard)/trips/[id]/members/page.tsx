"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { Users, Crown, Shield, User, Loader2, UserPlus } from "lucide-react";
import {
  listMembersAction,
  removeMemberAction,
  updateMemberRoleAction,
} from "@/app/actions/members";
import { useTripEvents } from "@/lib/hooks/use-trip-events";
import { useUser } from "@/lib/hooks/use-user";
import { MemberCard, type MemberWithProfile } from "@/components/members/member-card";
import { InviteMemberDialog } from "@/components/members/invite-member-dialog";
import type { TripMember } from "@/lib/types/database";

const roleOrder: Record<TripMember["role"], number> = {
  owner: 0,
  editor: 1,
  viewer: 2,
};

const roleLabelVi: Record<TripMember["role"], string> = {
  owner: "Chủ",
  editor: "Biên tập",
  viewer: "Xem",
};

export default function MembersPage() {
  const params = useParams();
  const tripId = params.id as string;
  const { user, loading: userLoading } = useUser();
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberActionError, setMemberActionError] = useState<string | null>(
    null
  );
  const mountedRef = useRef(true);

  const currentMember = members.find((m) => m.user_id === user?.id);
  const currentUserRole = currentMember?.role ?? "viewer";

  const fetchMembers = useCallback(async () => {
    const { data } = await listMembersAction(tripId);

    if (!mountedRef.current) return;

    if (data) {
      const sorted = [...data].sort(
        (a, b) => roleOrder[a.role] - roleOrder[b.role]
      );
      setMembers(sorted);
    }
    setLoading(false);
  }, [tripId]);

  useEffect(() => {
    mountedRef.current = true;
    fetchMembers();
    return () => {
      mountedRef.current = false;
    };
  }, [fetchMembers]);

  useTripEvents(tripId, ["members"], () => {
    void fetchMembers();
  });

  async function handleRemove(memberId: string) {
    setMemberActionError(null);
    const { error } = await removeMemberAction(memberId);
    if (error) {
      if (mountedRef.current) setMemberActionError(error.message);
      return;
    }
    if (mountedRef.current) {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    }
  }

  async function handleChangeRole(memberId: string, role: TripMember["role"]) {
    setMemberActionError(null);
    const { error } = await updateMemberRoleAction(memberId, role);

    if (error) {
      if (mountedRef.current) {
        setMemberActionError(error.message);
        void fetchMembers();
      }
      return;
    }

    if (mountedRef.current) {
      setMembers((prev) =>
        prev
          .map((m) => (m.id === memberId ? { ...m, role } : m))
          .sort((a, b) => roleOrder[a.role] - roleOrder[b.role])
      );
    }
  }

  if (loading || userLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="brutal-card p-8 flex flex-col items-center gap-4">
          <Loader2 className="size-8 animate-spin" strokeWidth={2.5} />
          <p className="font-bold text-sm">Đang tải thành viên...</p>
        </div>
      </div>
    );
  }

  const ownerCount = members.filter((m) => m.role === "owner").length;
  const editorCount = members.filter((m) => m.role === "editor").length;
  const viewerCount = members.filter((m) => m.role === "viewer").length;

  return (
    <div className="max-w-3xl mx-auto px-2 py-8">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 className="brutal-heading text-3xl flex items-center gap-3">
            <Users className="size-8" strokeWidth={2.5} />
            Thành viên
          </h1>
          <p className="text-gray-600 font-medium mt-1">
            {members.length} thành viên
          </p>
        </div>

        {currentUserRole === "owner" && (
          <InviteMemberDialog tripId={tripId} onInvited={fetchMembers}>
            <button className="brutal-btn-blue h-11 px-5 text-sm flex items-center gap-2">
              <UserPlus className="size-4" strokeWidth={2.5} />
              Mời thành viên
            </button>
          </InviteMemberDialog>
        )}
      </div>

      {memberActionError && (
        <div
          role="alert"
          className="mb-4 border border-red-600 bg-red-50 px-3 py-2 text-sm font-bold text-red-800 rounded-lg"
        >
          {memberActionError}
        </div>
      )}

      <div className="flex gap-3 mb-6 flex-wrap">
        <div className="brutal-badge bg-[#5EEAD4]/70 text-[#0F2A33]">
          <Crown className="size-3 mr-1" strokeWidth={2.5} />
          {ownerCount} Chủ
        </div>
        <div className="brutal-badge bg-[#7DD3FC]/70 text-[#0F2A33]">
          <Shield className="size-3 mr-1" strokeWidth={2.5} />
          {editorCount} Biên tập
        </div>
        <div className="brutal-badge bg-gray-300 text-[#0F2A33]">
          <User className="size-3 mr-1" strokeWidth={2.5} />
          {viewerCount} Xem
        </div>
      </div>

      {currentMember && (
        <div className="mb-6 p-3 border border-dashed border-white/70 bg-white/40 rounded-lg">
          <p className="text-xs font-bold text-gray-500">
            Vai trò của bạn
          </p>
          <p className="font-bold text-lg mt-0.5">
            {roleLabelVi[currentUserRole]}
          </p>
        </div>
      )}

      <div className="space-y-4">
        {members.map((member) => (
          <MemberCard
            key={member.id}
            member={member}
            currentUserRole={currentUserRole}
            currentUserId={user?.id ?? ""}
            onRemove={handleRemove}
            onChangeRole={handleChangeRole}
          />
        ))}
      </div>

      {members.length === 0 && (
        <div className="brutal-card p-12 text-center">
          <Users className="size-12 mx-auto mb-4 text-gray-400" strokeWidth={2.5} />
          <h2 className="brutal-heading text-xl mb-2">Chưa có thành viên</h2>
          <p className="text-gray-500 font-medium">
            Mời mọi người cùng tham gia chuyến đi này.
          </p>
        </div>
      )}
    </div>
  );
}
