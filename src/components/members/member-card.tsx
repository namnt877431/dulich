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
    badgeClass: "bg-[#A3E635] text-black",
    borderClass: "border-[#A3E635]",
  },
  editor: {
    label: "Biên tập viên",
    icon: Shield,
    badgeClass: "bg-[#60A5FA] text-black",
    borderClass: "border-[#60A5FA]",
  },
  viewer: {
    label: "Người xem",
    icon: User,
    badgeClass: "bg-gray-300 text-black",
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
  const joinDate = new Date(member.joined_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="brutal-card p-3 sm:p-4">
      <div className="flex items-start gap-4">
        <div className={cn("rounded-full border-[3px] p-0.5", config.borderClass)}>
          <Avatar size="lg">
            {member.profiles.avatar_url && (
              <AvatarImage
                src={member.profiles.avatar_url}
                alt={member.profiles.display_name}
              />
            )}
            <AvatarFallback className="bg-gray-200 font-black text-sm">
              {getInitials(member.profiles.display_name)}
            </AvatarFallback>
          </Avatar>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-black text-base truncate">
              {member.profiles.display_name}
            </h3>
            <span className={cn("brutal-badge", config.badgeClass)}>
              <RoleIcon className="size-3 mr-1" strokeWidth={2.5} />
              {config.label}
            </span>
          </div>
          <p className="text-sm text-gray-600 truncate mt-0.5">
            {member.profiles.email}
          </p>
          <p className="text-xs text-gray-400 mt-1 font-bold uppercase">
            Tham gia {joinDate}
          </p>
        </div>

        {isOwner && !isSelf && (
          <div className="flex items-center gap-2 shrink-0">
            <Select
              value={member.role}
              onValueChange={(val) =>
                val && onChangeRole(member.id, val as TripMember["role"])
              }
            >
              <SelectTrigger className="brutal-input h-8 w-28 text-xs font-black uppercase">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Biên tập viên</SelectItem>
                <SelectItem value="viewer">Người xem</SelectItem>
              </SelectContent>
            </Select>

            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="brutal-btn bg-red-100 text-red-600 p-2 border-2"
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
