"use client";

import { useState } from "react";
import { Users, UserPlus } from "lucide-react";
import {
  removeMemberAction,
  updateMemberRoleAction,
} from "@/app/actions/members";
import { useTrip } from "@/components/trips/trip-data";
import { MemberCard } from "@/components/members/member-card";
import { InviteMemberDialog } from "@/components/members/invite-member-dialog";
import type { TripMember } from "@/lib/types/database";

const roleOrder: Record<TripMember["role"], number> = {
  owner: 0,
  editor: 1,
  viewer: 2,
};

export default function MembersPage() {
  const { tripId, members: unsorted, me, setMembers, refresh } = useTrip();
  const [memberActionError, setMemberActionError] = useState<string | null>(null);

  const members = [...unsorted].sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);
  const currentMember = members.find((m) => m.user_id === me.id);
  const currentUserRole = currentMember?.role ?? "viewer";

  async function handleRemove(memberId: string) {
    setMemberActionError(null);
    const { error } = await removeMemberAction(memberId);
    if (error) {
      setMemberActionError(error.message);
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
  }

  async function handleChangeRole(memberId: string, role: TripMember["role"]) {
    setMemberActionError(null);
    setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)));
    const { error } = await updateMemberRoleAction(memberId, role);
    if (error) {
      setMemberActionError(error.message);
      await refresh("members");
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-3 flex items-center justify-between gap-4 sm:mb-6">
        <div>
          <h1 className="brutal-heading text-2xl sm:text-4xl">
            Thành viên
          </h1>
          <p className="mt-0.5 text-sm text-[#123640]/85 sm:text-base">
            {members.length === 1 ? "Mới có mình bạn" : `${members.length} người đi cùng nhau`}
          </p>
        </div>

        {currentUserRole === "owner" && (
          <InviteMemberDialog tripId={tripId} onInvited={() => void refresh("members")}>
            <button className="brutal-btn-lime h-11 px-5 text-sm flex items-center gap-2">
              <UserPlus className="size-4" strokeWidth={2.5} />
              Mời thành viên
            </button>
          </InviteMemberDialog>
        )}
      </div>

      {memberActionError && (
        <div
          role="alert"
          className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
        >
          {memberActionError}
        </div>
      )}

      <div className="brutal-card divide-y divide-[#123640]/10">
        {members.map((member) => (
          <MemberCard
            key={member.id}
            member={member}
            currentUserRole={currentUserRole}
            currentUserId={me.id}
            onRemove={handleRemove}
            onChangeRole={handleChangeRole}
          />
        ))}
      </div>

      {members.length === 0 && (
        <div className="brutal-card p-12 text-center">
          <Users className="size-12 mx-auto mb-4 text-gray-400" strokeWidth={2.5} />
          <h2 className="brutal-heading text-xl mb-2">Chưa có thành viên</h2>
          <p className="text-[#123640]/75 font-medium">
            Mời mọi người cùng tham gia chuyến đi này.
          </p>
        </div>
      )}
    </div>
  );
}
