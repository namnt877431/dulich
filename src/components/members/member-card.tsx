"use client";

import { useState } from "react";
import { Crown, Shield, User, Trash2 } from "lucide-react";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDateKey, vnDateKey } from "@/lib/utils/vn-time";
import type { TripMember, Profile } from "@/lib/types/database";

export type MemberWithProfile = TripMember & { profiles: Profile };

interface MemberCardProps {
  member: MemberWithProfile;
  currentUserRole: TripMember["role"];
  currentUserId: string;
  onRemove: (memberId: string) => void | Promise<void>;
  onChangeRole: (memberId: string, role: TripMember["role"]) => void;
}

const roleConfig = {
  owner: {
    label: "Chủ sở hữu",
    icon: Crown,
    badgeClass: "bg-[#5EEAD4]/70 text-[#123640]",
    borderClass: "border-[#5EEAD4]",
  },
  editor: {
    label: "Biên tập viên",
    icon: Shield,
    badgeClass: "bg-[#7DD3FC]/70 text-[#123640]",
    borderClass: "border-[#7DD3FC]",
  },
  viewer: {
    label: "Người xem",
    icon: User,
    badgeClass: "bg-gray-300 text-[#123640]",
    borderClass: "border-gray-400",
  },
} as const;

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function MemberCard({
  member,
  currentUserRole,
  currentUserId,
  onRemove,
  onChangeRole,
}: MemberCardProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const config = roleConfig[member.role];
  const RoleIcon = config.icon;
  const isOwner = currentUserRole === "owner";
  const isSelf = member.user_id === currentUserId;
  const manageable = isOwner && !isSelf;
  const joinDate = formatDateKey(vnDateKey(member.joined_at));

  return (
    <div className="brutal-card p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className={cn("rounded-full border p-0.5", config.borderClass)}>
          <Avatar size="lg">
            {member.profiles.avatar_url && (
              <AvatarImage
                src={member.profiles.avatar_url}
                alt={member.profiles.display_name}
              />
            )}
            <AvatarFallback className="bg-white/60 font-bold text-sm">
              {getInitials(member.profiles.display_name)}
            </AvatarFallback>
          </Avatar>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-base truncate">
              {member.profiles.display_name}
            </h3>
            {manageable ? null : (
              <span className={cn("brutal-badge", config.badgeClass)}>
                <RoleIcon className="size-3 mr-1" strokeWidth={2.5} aria-hidden />
                {config.label}
              </span>
            )}
          </div>
          <p className="text-sm text-[#123640]/80 truncate">
            {member.profiles.email}
          </p>
          <p className="text-xs text-[#123640]/75 mt-0.5">
            Tham gia {joinDate}
          </p>
        </div>

        {manageable && (
          <div className="flex w-full shrink-0 items-center gap-2 pl-16 sm:w-auto sm:pl-0">
            <Select
              value={member.role}
              onValueChange={(val) =>
                val && onChangeRole(member.id, val as TripMember["role"])
              }
            >
              <SelectTrigger className="brutal-input !h-10 w-40 text-sm font-semibold" aria-label={`Quyền của ${member.profiles.display_name}`}>
                <SelectValue>
                  {member.role === "editor" ? "Biên tập viên" : "Người xem"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Biên tập viên</SelectItem>
                <SelectItem value="viewer">Người xem</SelectItem>
              </SelectContent>
            </Select>

            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="grid size-10 place-items-center rounded-full bg-white/60 text-[#B42318] transition-colors hover:bg-white"
              aria-label={`Xóa ${member.profiles.display_name} khỏi chuyến`}
              title="Xóa thành viên"
            >
              <Trash2 className="size-4" strokeWidth={2.5} />
            </button>
          </div>
        )}
      </div>

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Xóa thành viên khỏi chuyến?"
        description={`${member.profiles.display_name} sẽ không còn truy cập chuyến đi này.`}
        confirmLabel="Xóa thành viên"
        onConfirm={() => onRemove(member.id)}
      />
    </div>
  );
}
