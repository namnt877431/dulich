"use client";

import { ChevronDown, Filter } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Profile, TripMember } from "@/lib/types/database";

type MemberWithProfile = TripMember & { profiles: Profile };

export interface MemberMultiFilterProps {
  members: MemberWithProfile[];
  selectedUserIds: string[];
  onChange: (userIds: string[]) => void;
  label: string;
}

function sortMembers(members: MemberWithProfile[]): MemberWithProfile[] {
  return [...members].sort((a, b) =>
    a.profiles.display_name.localeCompare(b.profiles.display_name, "vi")
  );
}

export function MemberMultiFilter({
  members,
  selectedUserIds,
  onChange,
  label,
}: MemberMultiFilterProps) {
  if (members.length === 0) return null;

  const ordered = sortMembers(members);

  function toggle(userId: string) {
    if (selectedUserIds.includes(userId)) {
      onChange(selectedUserIds.filter((id) => id !== userId));
    } else {
      onChange([...selectedUserIds, userId]);
    }
  }

  let summary: string;
  if (selectedUserIds.length === 0) {
    summary = "Tất cả";
  } else if (selectedUserIds.length === 1) {
    summary =
      members.find((m) => m.user_id === selectedUserIds[0])?.profiles
        .display_name ?? "1 người";
  } else {
    summary = `${selectedUserIds.length} người`;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex max-w-full items-center gap-1 border-2 border-black bg-white px-2 py-1 text-[10px] font-black uppercase shadow-[2px_2px_0_0_#000] outline-none transition-all hover:translate-x-px hover:translate-y-px hover:shadow-none sm:text-xs"
      >
        <Filter className="size-3.5 shrink-0" strokeWidth={2.5} />
        <span className="truncate">
          {label}: {summary}
        </span>
        <ChevronDown className="size-3.5 shrink-0" strokeWidth={2.5} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[220px]">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-wide text-gray-600">
            {label}
          </DropdownMenuLabel>
          <DropdownMenuItem
            className="text-xs font-bold"
            onClick={() => onChange([])}
          >
            Bỏ lọc (tất cả)
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {ordered.map((m) => (
            <DropdownMenuCheckboxItem
              key={m.user_id}
              checked={selectedUserIds.includes(m.user_id)}
              onCheckedChange={() => toggle(m.user_id)}
              className="text-xs font-bold"
            >
              {m.profiles.display_name}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
