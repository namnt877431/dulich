"use client";

import { useMemo, useRef, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import html2canvas from "html2canvas";
import { ImageDown, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ItineraryItem } from "@/lib/types/database";

const CATEGORY_LABEL: Record<ItineraryItem["category"], string> = {
  transport: "Di chuyển",
  accommodation: "Chỗ ở",
  activity: "Hoạt động",
  food: "Ẩm thực",
  other: "Khác",
};

function slugFilePart(name: string) {
  const s = name
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return s.slice(0, 48) || "chuyen-di";
}

function formatTimeRange(item: ItineraryItem) {
  if (!item.start_time && !item.end_time) return null;
  return `${item.start_time ?? "—"} – ${item.end_time ?? "—"}`;
}

/** Hex-only styles: html2canvas cannot parse modern CSS color functions (e.g. lab) from Tailwind v4 utilities. */
const PG = {
  black: "#000000",
  white: "#ffffff",
  gray50: "#f9fafb",
  gray300: "#d1d5db",
  gray400: "#9ca3af",
  gray500: "#6b7280",
  gray600: "#4b5563",
  gray700: "#374151",
  gray800: "#1f2937",
  lime: "#A3E635",
} as const;

export function PocketGuideExport({
  tripName,
  startDate,
  endDate,
  items,
}: {
  tripName: string;
  startDate: string;
  endDate: string;
  items: ItineraryItem[];
}) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const guideRef = useRef<HTMLDivElement>(null);

  const sorted = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.day_number !== b.day_number) return a.day_number - b.day_number;
        return a.sort_order - b.sort_order;
      }),
    [items]
  );

  const itemsByDay = useMemo(() => {
    const m = new Map<number, ItineraryItem[]>();
    for (const item of sorted) {
      const list = m.get(item.day_number) ?? [];
      list.push(item);
      m.set(item.day_number, list);
    }
    return m;
  }, [sorted]);

  const dayNumbers = useMemo(
    () => Array.from(itemsByDay.keys()).sort((a, b) => a - b),
    [itemsByDay]
  );

  const bookingNotes = useMemo(() => {
    return sorted
      .filter((i) => i.description?.trim())
      .map((i) => ({
        title: i.title,
        category: CATEGORY_LABEL[i.category],
        text: i.description!.trim(),
      }));
  }, [sorted]);

  function dayLabel(dayNum: number) {
    if (!startDate) return `Ngày ${dayNum}`;
    try {
      const d = addDays(parseISO(startDate + "T12:00:00"), dayNum - 1);
      return `${format(d, "EEEE, dd/MM/yyyy", { locale: vi })}`;
    } catch {
      return `Ngày ${dayNum}`;
    }
  }

  async function handleDownloadPng() {
    const el = guideRef.current;
    if (!el) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        backgroundColor: "#ffffff",
        logging: false,
        useCORS: true,
      });
      const stamp = format(new Date(), "yyyyMMdd-HHmm");
      const base = slugFilePart(tripName || "pocket-guide");
      const link = document.createElement("a");
      link.download = `tom-tat-hanh-trinh-${base}-${stamp}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setExporting(false);
    }
  }

  const tripRange =
    startDate && endDate
      ? `${format(parseISO(startDate + "T12:00:00"), "dd/MM/yyyy")} — ${format(
          parseISO(endDate + "T12:00:00"),
          "dd/MM/yyyy"
        )}`
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="brutal-btn px-3 py-2 text-xs font-black uppercase tracking-wide border-[3px] border-black bg-[#FACC15] brutal-shadow-sm hover:brutal-pressed inline-flex items-center gap-2"
        title="Lưu ảnh tóm tắt khi mất mạng"
      >
        <ImageDown className="h-4 w-4" strokeWidth={2.5} />
        Xuất ảnh tóm tắt
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton
          className="max-h-[90vh] gap-3 overflow-y-auto rounded-none border-[3px] border-black bg-white p-3 sm:max-w-lg sm:p-4"
        >
          <DialogHeader>
            <DialogTitle className="brutal-heading text-lg">
              The Pocket Guide
            </DialogTitle>
            <DialogDescription className="text-xs font-bold text-gray-600">
              Xem trước bên dưới, rồi tải PNG để lưu máy hoặc gửi Zalo — không cần mạng sau
              khi đã lưu.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <div className="rounded-none border-2 border-black bg-gray-50 p-2 max-h-[50vh] overflow-auto">
              <div
                ref={guideRef}
                style={{
                  width: 420,
                  maxWidth: "100%",
                  margin: "0 auto",
                  boxSizing: "border-box",
                  border: `3px solid ${PG.black}`,
                  backgroundColor: PG.white,
                  padding: "28px 26px 32px",
                  color: PG.black,
                  textAlign: "left",
                  fontFamily:
                    'system-ui, -apple-system, "Segoe UI", sans-serif',
                }}
              >
                <div
                  style={{
                    borderBottom: `3px solid ${PG.black}`,
                    paddingBottom: 16,
                    marginBottom: 20,
                  }}
                >
                  <p
                    style={{
                      fontSize: 10,
                      fontWeight: 900,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      color: PG.gray500,
                      margin: "0 0 8px 0",
                    }}
                  >
                    Tóm tắt hành trình
                  </p>
                  <h2
                    style={{
                      fontSize: 20,
                      fontWeight: 900,
                      lineHeight: 1.25,
                      margin: 0,
                    }}
                  >
                    {tripName || "Chuyến đi"}
                  </h2>
                  {tripRange && (
                    <p
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        margin: "10px 0 0 0",
                        color: PG.gray700,
                      }}
                    >
                      {tripRange}
                    </p>
                  )}
                </div>

                <section style={{ marginBottom: 22 }}>
                  <h3
                    style={{
                      fontSize: 11,
                      fontWeight: 900,
                      textTransform: "uppercase",
                      borderBottom: `2px solid ${PG.black}`,
                      paddingBottom: 6,
                      margin: "0 0 14px 0",
                    }}
                  >
                    Lịch trình rút gọn
                  </h3>
                  {dayNumbers.length === 0 ? (
                    <p
                      style={{
                        fontSize: 12,
                        color: PG.gray600,
                        fontWeight: 700,
                        margin: 0,
                      }}
                    >
                      Chưa có mục lịch trình.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                      {dayNumbers.map((dayNum) => (
                        <div key={dayNum}>
                          <p
                            style={{
                              fontSize: 11,
                              fontWeight: 900,
                              textTransform: "uppercase",
                              letterSpacing: "0.04em",
                              lineHeight: 1.35,
                              backgroundColor: PG.lime,
                              border: `2px solid ${PG.black}`,
                              padding: "10px 14px",
                              display: "block",
                              width: "100%",
                              boxSizing: "border-box",
                              margin: "0 0 14px 0",
                            }}
                          >
                            {dayLabel(dayNum)}
                          </p>
                          <ul style={{ listStyle: "none", margin: 0, padding: 0, paddingLeft: 4, display: "flex", flexDirection: "column", gap: 12 }}>
                            {(itemsByDay.get(dayNum) ?? []).map((item) => {
                              const time = formatTimeRange(item);
                              return (
                                <li
                                  key={item.id}
                                  style={{
                                    fontSize: 12,
                                    borderLeft: `3px solid ${PG.black}`,
                                    paddingLeft: 14,
                                    paddingTop: 2,
                                    paddingBottom: 2,
                                  }}
                                >
                                  <div
                                    style={{
                                      fontWeight: 700,
                                      display: "flex",
                                      flexWrap: "wrap",
                                      gap: "4px 8px",
                                    }}
                                  >
                                    <span>{item.title}</span>
                                    <span
                                      style={{
                                        fontSize: 10,
                                        fontWeight: 900,
                                        color: PG.gray600,
                                      }}
                                    >
                                      [{CATEGORY_LABEL[item.category]}]
                                    </span>
                                  </div>
                                  {time && (
                                    <div
                                      style={{
                                        fontSize: 11,
                                        color: PG.gray700,
                                        fontWeight: 600,
                                      }}
                                    >
                                      {time}
                                    </div>
                                  )}
                                  {item.location_name && (
                                    <div style={{ fontSize: 11, color: PG.gray700 }}>
                                      Địa điểm: {item.location_name}
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section style={{ marginTop: 4 }}>
                  <h3
                    style={{
                      fontSize: 11,
                      fontWeight: 900,
                      textTransform: "uppercase",
                      borderBottom: `2px solid ${PG.black}`,
                      paddingBottom: 6,
                      margin: "0 0 14px 0",
                    }}
                  >
                    Mã đặt chỗ &amp; ghi chú
                  </h3>
                  {bookingNotes.length === 0 ? (
                    <p
                      style={{
                        fontSize: 12,
                        color: PG.gray600,
                        fontWeight: 700,
                        margin: 0,
                      }}
                    >
                      Thêm ghi chú hoặc mã (PNR, mã phòng…) vào mô tả từng mục lịch
                      trình để hiển thị ở đây.
                    </p>
                  ) : (
                    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                      {bookingNotes.map((note, idx) => (
                        <li
                          key={`${note.title}-${idx}`}
                          style={{
                            fontSize: 12,
                            border: `2px solid ${PG.black}`,
                            padding: "12px 14px",
                            backgroundColor: PG.gray50,
                          }}
                        >
                          <div style={{ fontWeight: 900 }}>
                            {note.title}{" "}
                            <span style={{ fontSize: 10, color: PG.gray600 }}>
                              ({note.category})
                            </span>
                          </div>
                          <p
                            style={{
                              margin: "6px 0 0 0",
                              whiteSpace: "pre-wrap",
                              fontWeight: 600,
                              color: PG.gray800,
                            }}
                          >
                            {note.text}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <p
                  style={{
                    fontSize: 9,
                    fontWeight: 700,
                    color: PG.gray400,
                    margin: "22px 0 0 0",
                    paddingTop: 16,
                    borderTop: `1px solid ${PG.gray300}`,
                  }}
                >
                  Pocket Guide — Du lịch của bạn. Lưu offline trước khi lên đường.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPng}
              className="brutal-btn-lime w-full py-2.5 text-sm font-black uppercase border-[3px] border-black disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {exporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
                  Đang tạo ảnh…
                </>
              ) : (
                <>
                  <ImageDown className="h-4 w-4" strokeWidth={2.5} />
                  Tải ảnh PNG
                </>
              )}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
