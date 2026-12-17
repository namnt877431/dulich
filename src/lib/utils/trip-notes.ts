import type { NoteScope, TripNote } from "@/lib/types/database";

export const NOTE_SCOPES: { id: NoteScope; label: string; hint: string }[] = [
  { id: "before", label: "Trước khi đi", hint: "Tự ẩn từ ngày khởi hành" },
  { id: "trip", label: "Suốt chuyến", hint: "Hiện tới hết chuyến" },
];

/** Lưu ý trước khi đi hết tác dụng khi chuyến đã bắt đầu. */
export function noteIsOver(note: TripNote, departed: boolean): boolean {
  return departed && note.scope === "before";
}
