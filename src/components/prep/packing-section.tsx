"use client";

import { useState } from "react";
import { Check, EllipsisVertical, Pencil, Plus, Trash2 } from "lucide-react";
import {
  addPackingItemsAction,
  assignPackingItemAction,
  deletePackingItemAction,
  renamePackingItemAction,
} from "@/app/actions/prep";
import { useTrip } from "@/components/trips/trip-data";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePacking } from "@/lib/hooks/use-packing";
import type { PackingItem, PackingKind } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const COPY: Record<PackingKind, { title: string; hint: string; placeholder: string; ideas: string[] }> = {
  each: {
    title: "Mỗi người tự mang",
    hint: "Ai xếp xong thì tự đánh dấu phần mình",
    placeholder: "Thêm món, VD: áo khoác",
    ideas: [
      "CCCD hoặc hộ chiếu",
      "Sạc và pin dự phòng",
      "Quần áo",
      "Đồ vệ sinh cá nhân",
      "Thuốc đang dùng",
      "Kem chống nắng",
      "Áo khoác",
      "Dép đi lại",
    ],
  },
  shared: {
    title: "Đồ chung",
    hint: "Mỗi món chỉ cần một người mang",
    placeholder: "Thêm món, VD: loa nhỏ",
    ideas: ["Túi thuốc, băng cá nhân", "Ổ cắm nối dài", "Đồ ăn vặt", "Loa nhỏ", "Túi rác", "Bộ bài"],
  },
};

const IDEAS_SHOWN = 5;

export function PackingSection({ kind }: { kind: PackingKind }) {
  const { tripId, packing, me, canEdit, setPacking } = useTrip();
  const { packed, toggle, run, error } = usePacking();
  const copy = COPY[kind];
  const items = packing.filter((i) => i.kind === kind);
  const [draft, setDraft] = useState("");
  const doneCount = items.filter(packed).length;
  const have = new Set(items.map((i) => i.title.toLowerCase()));
  const ideas = copy.ideas.filter((t) => !have.has(t.toLowerCase())).slice(0, IDEAS_SHOWN);

  async function add(titles: string[]) {
    const list = titles.map((t) => t.trim()).filter(Boolean);
    if (list.length === 0) return true;
    return run(addPackingItemsAction(tripId, list, kind));
  }

  return (
    <section className="brutal-card p-3.5 sm:p-5" aria-label={copy.title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="brutal-heading text-lg sm:text-xl">{copy.title}</h2>
          <p className="text-sm text-[#123640]/80">{copy.hint}</p>
        </div>
        {items.length > 0 ? (
          <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-sm font-semibold tabular-nums">
            {doneCount}/{items.length}
          </span>
        ) : null}
      </div>

      {items.length > 0 ? (
        <ul className="mt-1.5 divide-y divide-[#123640]/10">
          {items.map((item) => (
            <PackingRow
              key={item.id}
              item={item}
              done={packed(item)}
              canTick={kind === "each" || canEdit || item.assignee_id === me.id}
              onToggle={() => void toggle(item)}
              onAssign={(userId) => void run(assignPackingItemAction(item.id, userId))}
              onRename={(title) => run(renamePackingItemAction(item.id, title))}
              onDelete={() => {
                setPacking((prev) => prev.filter((i) => i.id !== item.id));
                void run(deletePackingItemAction(item.id));
              }}
            />
          ))}
        </ul>
      ) : !canEdit ? (
        <p className="mt-3 text-sm text-[#123640]/80">Chưa có món nào.</p>
      ) : null}

      {canEdit ? (
        <>
          <form
            className="mt-2 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const title = draft;
              setDraft("");
              if (!(await add([title]))) setDraft(title);
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onPaste={(e) => {
                // Dán cả danh sách (mỗi dòng một món) thì thêm luôn từng món
                const lines = e.clipboardData
                  .getData("text")
                  .split(/\r?\n/)
                  .map((l) => l.replace(/^\s*(?:[-*•+]|\d+[.)]|\[[ x]?\])\s*/i, "").trim())
                  .filter(Boolean);
                if (lines.length < 2) return;
                e.preventDefault();
                void add(lines);
              }}
              maxLength={120}
              aria-label={`Thêm món vào ${copy.title.toLowerCase()}`}
              placeholder={copy.placeholder}
              className="glass-input min-h-11 min-w-0 flex-1 rounded-full px-4 text-base sm:text-sm"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Thêm món"
              className="brutal-btn-lime size-11 shrink-0 !p-0 disabled:opacity-50"
            >
              <Plus className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
          </form>
          {ideas.length > 0 ? (
            <div className="-mx-3.5 mt-2 flex gap-1.5 overflow-x-auto px-3.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Gợi ý">
              {ideas.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => void add([idea])}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/45 px-3 text-sm transition-colors hover:bg-white"
                >
                  <Plus className="size-3.5" strokeWidth={2.5} aria-hidden />
                  {idea}
                </button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function PackingRow({
  item,
  done,
  canTick,
  onToggle,
  onAssign,
  onRename,
  onDelete,
}: {
  item: PackingItem;
  done: boolean;
  canTick: boolean;
  onToggle: () => void;
  onAssign: (userId: string | null) => void;
  onRename: (title: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const { members, canEdit, me } = useTrip();
  const [draft, setDraft] = useState<string | null>(null);

  const carrier = members.find((m) => m.user_id === item.assignee_id);
  const nameOf = (userId: string, name: string) => (userId === me.id ? "Bạn" : name);
  const othersDone = members.filter(
    (m) => m.user_id !== me.id && item.checked_by.includes(m.user_id)
  ).length;
  const finished = othersDone + (done ? 1 : 0);

  if (draft !== null) {
    return (
      <li className="py-2">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (draft.trim() === item.title || (await onRename(draft))) setDraft(null);
          }}
        >
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
            maxLength={120}
            aria-label="Tên món"
            className="glass-input min-h-11 min-w-40 flex-1 rounded-full px-4 text-base sm:text-sm"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="brutal-btn-lime min-h-11 px-4 text-sm disabled:opacity-50"
          >
            Lưu
          </button>
          <button type="button" onClick={() => setDraft(null)} className="brutal-btn min-h-11 px-4 text-sm">
            Hủy
          </button>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        disabled={!canTick}
        onClick={onToggle}
        className="group flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl text-left disabled:cursor-default"
      >
        <span
          aria-hidden
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors",
            done
              ? "border-[#D64C15] bg-[#D64C15] text-white"
              : "border-[#123640]/35 bg-white/60 group-enabled:group-hover:border-[#D64C15]"
          )}
        >
          {done ? <Check className="size-4" strokeWidth={3} /> : null}
        </span>
        <span className="min-w-0">
          <span className={cn("block break-words font-medium leading-snug", done && "text-[#123640]/70")}>
            {item.title}
          </span>
          {item.kind === "each" && members.length > 1 ? (
            <span className="block text-xs tabular-nums text-[#123640]/75">
              {finished === members.length ? "Cả nhóm đã xong" : `${finished}/${members.length} người đã xong`}
            </span>
          ) : null}
        </span>
      </button>

      {item.kind === "shared" ? (
        canEdit ? (
          <select
            value={carrier?.user_id ?? ""}
            onChange={(e) => onAssign(e.target.value || null)}
            aria-label={`Ai mang ${item.title}`}
            className={cn(
              "min-h-10 w-32 shrink-0 truncate rounded-full px-3 text-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#D64C15]",
              carrier ? "bg-[#BFEDE6] font-semibold" : "bg-white/60 text-[#123640]/80"
            )}
          >
            <option value="">Ai mang?</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {nameOf(m.user_id, m.profiles.display_name)}
              </option>
            ))}
          </select>
        ) : (
          <span className="shrink-0 rounded-full bg-white/60 px-3 py-1.5 text-sm">
            {carrier ? nameOf(carrier.user_id, carrier.profiles.display_name) : "Chưa ai mang"}
          </span>
        )
      ) : null}

      {canEdit ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Sửa hoặc xóa ${item.title}`}
            className="grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/70"
          >
            <EllipsisVertical className="size-[1.05rem]" strokeWidth={2} aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-36">
            <DropdownMenuItem className="min-h-10 gap-2" onClick={() => setDraft(item.title)}>
              <Pencil className="size-4" strokeWidth={2} aria-hidden />
              Đổi tên
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-10 gap-2 text-[#B42318]" onClick={onDelete}>
              <Trash2 className="size-4" strokeWidth={2} aria-hidden />
              Xóa
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </li>
  );
}
