"use client";

import { useId, useState } from "react";
import { EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import {
  createNoteAction,
  deleteNoteAction,
  updateNoteAction,
} from "@/app/actions/prep";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Linkified } from "@/components/prep/linkified";
import { useTrip } from "@/components/trips/trip-data";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NoteScope, TripNote } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { NOTE_SCOPES, noteIsOver } from "@/lib/utils/trip-notes";
import { formatDateKey, vnDateKey } from "@/lib/utils/vn-time";

const MAX_LENGTH = 4000;

type Outcome = Promise<{ error: { message: string } | null }>;

export function TripNotes() {
  const { tripId, trip, notes, now, canEdit, refresh } = useTrip();
  const departed = vnDateKey(now) >= trip.start_date;
  // Lưu ý đã hết hạn xuống cuối, trong từng nhóm vẫn giữ thứ tự cũ
  const sorted = [
    ...notes.filter((n) => !noteIsOver(n, departed)),
    ...notes.filter((n) => noteIsOver(n, departed)),
  ];

  /** Trả về thông báo lỗi, hoặc null nếu xong */
  async function run(action: Outcome): Promise<string | null> {
    const { error } = await action.catch(() => ({
      error: { message: "Không kết nối được máy chủ. Vui lòng thử lại." },
    }));
    await refresh("prep");
    return error?.message ?? null;
  }

  return (
    <section aria-label="Lưu ý" className="space-y-3">
      {canEdit ? (
        <div className="brutal-card p-4 sm:p-5">
          <h2 className="brutal-heading text-xl">Lưu ý</h2>
          <NoteEditor
            placeholder="VD: Nhận phòng sau 14:00, gọi trước cho chủ nhà"
            submitLabel="Thêm lưu ý"
            initialScope={departed ? "trip" : "before"}
            onSubmit={(body, scope) => run(createNoteAction(tripId, body, scope))}
          />
        </div>
      ) : (
        <h2 className="brutal-heading text-xl max-lg:sr-only">Lưu ý</h2>
      )}

      {notes.length === 0 && !canEdit ? (
        <p className="brutal-card p-5 text-sm text-[#123640]/80">Chưa có lưu ý nào.</p>
      ) : null}
      {notes.length > 0 ? (
        <ul className="space-y-3">
          {sorted.map((note) => (
            <NoteCard key={note.id} note={note} over={noteIsOver(note, departed)} run={run} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function NoteEditor({
  initial = "",
  initialScope,
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: string;
  initialScope: NoteScope;
  placeholder?: string;
  submitLabel: string;
  onSubmit: (body: string, scope: NoteScope) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [body, setBody] = useState(initial);
  const [scope, setScope] = useState(initialScope);
  const groupName = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="mt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        const failed = await onSubmit(body, scope);
        setSaving(false);
        setError(failed ?? "");
        if (!failed) setBody("");
      }}
    >
      <textarea
        autoFocus={!!onCancel}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={MAX_LENGTH}
        rows={2}
        aria-label="Nội dung lưu ý"
        placeholder={placeholder}
        className="glass-input field-sizing-content max-h-80 min-h-[4.5rem] w-full resize-none !rounded-3xl px-4 py-3 text-base leading-relaxed sm:text-sm"
      />
      <fieldset className="mt-2 grid grid-cols-2 gap-2">
        <legend className="sr-only">Lưu ý này hiện khi nào</legend>
        {NOTE_SCOPES.map((s) => (
          <label
            key={s.id}
            className="flex min-h-14 cursor-pointer flex-col justify-center rounded-2xl border border-[#123640]/15 bg-white/30 px-3 py-2 transition-colors hover:bg-white/55 has-checked:border-[#D64C15] has-checked:bg-white/80 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#123640]"
          >
            <input
              type="radio"
              name={groupName}
              value={s.id}
              checked={scope === s.id}
              onChange={() => setScope(s.id)}
              className="sr-only"
            />
            <span className="text-sm font-semibold">{s.label}</span>
            <span className="text-xs text-[#123640]/80">{s.hint}</span>
          </label>
        ))}
      </fieldset>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
      <div className="mt-2 flex justify-end gap-2">
        {onCancel ? (
          <button type="button" onClick={onCancel} className="brutal-btn min-h-11 px-5 text-sm">
            Hủy
          </button>
        ) : null}
        <button
          type="submit"
          disabled={saving || !body.trim()}
          className="brutal-btn-lime min-h-11 px-5 text-sm disabled:opacity-50"
        >
          {saving ? "Đang lưu" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function NoteCard({
  note,
  over,
  run,
}: {
  note: TripNote;
  /** Lưu ý trước khi đi mà chuyến đã bắt đầu */
  over: boolean;
  run: (action: Outcome) => Promise<string | null>;
}) {
  const { members, me, canEdit } = useTrip();
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [error, setError] = useState("");

  const author = members.find((m) => m.user_id === note.created_by);
  const authorName = author
    ? author.user_id === me.id
      ? "Bạn"
      : author.profiles.display_name
    : "Người đã rời nhóm";

  if (editing) {
    return (
      <li className="brutal-card p-4 pt-1">
        <NoteEditor
          initial={note.body}
          initialScope={note.scope}
          submitLabel="Lưu"
          onCancel={() => setEditing(false)}
          onSubmit={async (body, scope) => {
            const failed = await run(updateNoteAction(note.id, body, scope));
            if (!failed) setEditing(false);
            return failed;
          }}
        />
      </li>
    );
  }

  return (
    <li className="brutal-card p-4">
      <p
        className={cn("whitespace-pre-line break-words leading-relaxed", over && "text-[#123640]/70")}
      >
        <Linkified text={note.body} />
      </p>
      <div className="mt-2 flex items-center gap-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 font-semibold",
              over ? "bg-white/50" : note.scope === "before" ? "bg-[#FFD9B8]" : "bg-[#BFEDE6]"
            )}
          >
            {over ? "Đã ẩn từ ngày đi" : NOTE_SCOPES.find((s) => s.id === note.scope)?.label}
          </span>
          <span className="text-[#123640]/75">
            {authorName}, {formatDateKey(vnDateKey(note.created_at))}
          </span>
        </div>
        {canEdit ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Sửa hoặc xóa lưu ý"
                className="grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/70"
              >
                <EllipsisVertical className="size-[1.05rem]" strokeWidth={2} aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-36">
                <DropdownMenuItem className="min-h-10 gap-2" onClick={() => setEditing(true)}>
                  <Pencil className="size-4" strokeWidth={2} aria-hidden />
                  Sửa
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-10 gap-2 text-[#B42318]"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="size-4" strokeWidth={2} aria-hidden />
                  Xóa
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Xóa lưu ý này?"
        description="Cả nhóm sẽ không còn thấy lưu ý này nữa."
        confirmLabel="Xóa lưu ý"
        onConfirm={async () => setError((await run(deleteNoteAction(note.id))) ?? "")}
      />
    </li>
  );
}
