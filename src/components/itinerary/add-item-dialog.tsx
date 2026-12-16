"use client";

import { useState, useEffect, useRef } from "react";
import { Check, ClipboardPaste, Clock, LoaderCircle, MapPin } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { itineraryItemSchema } from "@/lib/validations";
import {
  createItineraryItemAction,
  updateItineraryItemAction,
} from "@/app/actions/itinerary";
import type { ItineraryItem } from "@/lib/types/database";
import {
  isGoogleMapsRelatedUrl,
  normalizeGoogleMapsInput,
  parseGoogleMapsUrl,
} from "@/lib/utils/google-maps";
import { LocationPickerMap } from "@/components/map/location-picker-map";

const CATEGORIES = [
  { value: "activity", label: "Hoạt động", color: "bg-[#5EEAD4]/70" },
  { value: "transport", label: "Di chuyển", color: "bg-[#7DD3FC]/70" },
  { value: "accommodation", label: "Chỗ ở", color: "bg-[#FDBA74]/70" },
  { value: "food", label: "Ẩm thực", color: "bg-[#F9A8D4]/70" },
  { value: "other", label: "Khác", color: "bg-gray-300" },
] as const;

type LinkPlace = {
  /** Link đã mở ra hết các lớp rút gọn */
  url: string;
  latitude: number;
  longitude: number;
  name: string | null;
  /** Vị trí có thể lệch, nhắc người dùng nhìn lại */
  approximate: boolean;
};

/** Đọc link Google Maps (kể cả link rút gọn từ app điện thoại) thành một địa điểm. */
async function readMapsLink(raw: string): Promise<LinkPlace | { url: string; error: string; name?: string | null }> {
  const url = normalizeGoogleMapsInput(raw);
  if (!isGoogleMapsRelatedUrl(url)) {
    return { url, error: "Đây không phải link Google Maps. Trong app, bấm Chia sẻ rồi sao chép link." };
  }
  const direct = parseGoogleMapsUrl(url);
  if (direct) {
    return {
      url,
      latitude: parseFloat(direct.latitude),
      longitude: parseFloat(direct.longitude),
      name: direct.placeName,
      approximate: false,
    };
  }
  try {
    const res = await fetch("/api/resolve-maps-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, mode: "strictFast" }),
      signal: AbortSignal.timeout(9_000),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      latitude?: string;
      longitude?: string;
      placeName?: string | null;
      resolvedUrl?: string;
      approximate?: boolean;
    };
    const resolved = data.resolvedUrl || url;
    const latitude = parseFloat(data.latitude ?? "");
    const longitude = parseFloat(data.longitude ?? "");
    if (data.ok && Number.isFinite(latitude) && Number.isFinite(longitude)) {
      return {
        url: resolved,
        latitude,
        longitude,
        name: data.placeName ?? null,
        approximate: data.approximate === true,
      };
    }
    return {
      url: resolved,
      name: data.placeName,
      error: "Chưa tìm được vị trí của nơi này. Chọn điểm trên bản đồ bên dưới.",
    };
  } catch {
    return { url, error: "Chưa đọc được link. Thử dán lại, hoặc chọn điểm trên bản đồ bên dưới." };
  }
}

interface AddItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tripId: string;
  dayNumber: number;
  sortOrder: number;
  editItem?: ItineraryItem | null;
  onSaved: () => void;
}

export function AddItemDialog({
  open,
  onOpenChange,
  tripId,
  dayNumber,
  sortOrder,
  editItem,
  onSaved,
}: AddItemDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locationName, setLocationName] = useState("");
  const [category, setCategory] = useState<ItineraryItem["category"]>("activity");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [googleMapsLink, setGoogleMapsLink] = useState("");
  const [pickedLat, setPickedLat] = useState<number | null>(null);
  const [pickedLng, setPickedLng] = useState<number | null>(null);
  const [linkState, setLinkState] = useState<"idle" | "reading" | "found" | "approximate">("idle");
  /** Link mà vị trí đang chọn được lấy từ đó: lưu lại không cần đọc lần nữa, và không đè điểm đã chỉnh tay */
  const readLink = useRef("");
  const [mapPickerKey, setMapPickerKey] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const isEdit = !!editItem;

  useEffect(() => {
    if (editItem) {
      setTitle(editItem.title);
      setDescription(editItem.description ?? "");
      setLocationName(editItem.location_name ?? "");
      setCategory(editItem.category);
      setStartTime(editItem.start_time ?? "");
      setEndTime(editItem.end_time ?? "");
      setGoogleMapsLink(editItem.google_maps_url ?? "");
      if (
        editItem.latitude != null &&
        editItem.longitude != null &&
        Number.isFinite(editItem.latitude) &&
        Number.isFinite(editItem.longitude)
      ) {
        setPickedLat(editItem.latitude);
        setPickedLng(editItem.longitude);
      } else {
        setPickedLat(null);
        setPickedLng(null);
      }
    } else {
      setTitle("");
      setDescription("");
      setLocationName("");
      setCategory("activity");
      setStartTime("");
      setEndTime("");
      setGoogleMapsLink("");
      setPickedLat(null);
      setPickedLng(null);
    }
    readLink.current = editItem?.google_maps_url ?? "";
    setLinkState("idle");
    setErrors({});
  }, [editItem, open]);

  useEffect(() => {
    if (open) setMapPickerKey((k) => k + 1);
  }, [open]);

  useEffect(() => {
    if (!open || pickedLat == null || pickedLng == null) return;
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(
          `/api/reverse-geocode?lat=${encodeURIComponent(String(pickedLat))}&lon=${encodeURIComponent(String(pickedLng))}`
        );
        const j = (await r.json()) as { displayName?: string | null };
        if (typeof j.displayName === "string" && j.displayName.trim()) {
          setLocationName((prev) =>
            prev.trim() ? prev : j.displayName!.trim()
          );
        }
      } catch {
        /* bỏ qua */
      }
    }, 550);
    return () => clearTimeout(t);
  }, [open, pickedLat, pickedLng]);

  async function applyLink(raw: string): Promise<LinkPlace | null> {
    const asked = raw.trim();
    readLink.current = asked;
    setLinkState("reading");
    setErrors((prev) => ({ ...prev, google_maps_url: "" }));
    const place = await readMapsLink(asked);
    // Trong lúc chờ, người dùng đã dán link khác hoặc đóng hộp thoại
    if (readLink.current !== asked) return null;
    readLink.current = place.url;
    setGoogleMapsLink(place.url);
    if (place.name) {
      const name = place.name;
      setTitle((prev) => (prev.trim() ? prev : name));
      setLocationName((prev) => (prev.trim() ? prev : name));
    }
    if ("error" in place) {
      setLinkState("idle");
      setErrors((prev) => ({ ...prev, google_maps_url: place.error }));
      return null;
    }
    setPickedLat(place.latitude);
    setPickedLng(place.longitude);
    setLinkState(place.approximate ? "approximate" : "found");
    return place;
  }

  function handleLinkChange(value: string) {
    setGoogleMapsLink(value);
    const link = value.trim();
    if (!link) {
      readLink.current = "";
      setLinkState("idle");
      setErrors((prev) => ({ ...prev, google_maps_url: "" }));
    } else if (link !== readLink.current && isGoogleMapsRelatedUrl(link)) {
      void applyLink(link);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setSaving(true);

    let mapsUrl: string | null = googleMapsLink.trim() || null;
    let latitude = pickedLat;
    let longitude = pickedLng;
    let placeName = locationName;

    if (mapsUrl && (mapsUrl !== readLink.current || linkState === "reading")) {
      const place = await applyLink(mapsUrl);
      if (place) {
        mapsUrl = place.url;
        latitude = place.latitude;
        longitude = place.longitude;
        placeName = placeName || place.name || "";
      } else if (latitude == null || longitude == null) {
        setSaving(false);
        return;
      }
    }

    const data = {
      title,
      description: description || undefined,
      location_name: placeName || undefined,
      category,
      start_time: startTime || null,
      end_time: endTime || null,
      latitude,
      longitude,
      google_maps_url: mapsUrl,
      day_number: editItem?.day_number ?? dayNumber,
      sort_order: editItem?.sort_order ?? sortOrder,
    };

    const result = itineraryItemSchema.safeParse(data);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0]?.toString();
        if (key) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      setSaving(false);
      return;
    }

    const { error } =
      isEdit && editItem
        ? await updateItineraryItemAction(editItem.id, result.data)
        : await createItineraryItemAction(tripId, result.data);

    if (error) {
      setErrors({ title: error.message });
      setSaving(false);
      return;
    }

    setSaving(false);
    onSaved();
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && saving) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="min-w-0 max-h-[90vh] overflow-y-auto overflow-x-hidden border border-white/70 brutal-shadow-lg bg-white/70 sm:max-w-lg rounded-xl">
        <DialogHeader>
          <DialogTitle className="brutal-heading text-xl">
            {isEdit ? "Sửa mục" : "Thêm mục"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Cập nhật chi tiết cho mục lịch trình này."
              : `Thêm mục mới cho Ngày ${dayNumber}.`}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-w-0 flex-col gap-3"
        >
          <div>
            <Label htmlFor="maps-link" className="text-xs font-bold">
              Link Google Maps
            </Label>
            <div className="mt-1 flex gap-2">
              <Input
                id="maps-link"
                inputMode="url"
                value={googleMapsLink}
                onChange={(e) => handleLinkChange(e.target.value)}
                placeholder="Dán link chia sẻ, tên và vị trí tự điền"
                className="brutal-input flex-1"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) handleLinkChange(text);
                  } catch {
                    setErrors((prev) => ({
                      ...prev,
                      google_maps_url: "Trình duyệt không cho đọc bộ nhớ tạm. Hãy dán thẳng vào ô.",
                    }));
                  }
                }}
                className="brutal-btn min-h-10 shrink-0 gap-1.5 px-4 text-sm"
              >
                <ClipboardPaste className="size-4" strokeWidth={2} aria-hidden />
                Dán
              </button>
            </div>
            <div role="status" className="text-xs">
              {linkState === "reading" ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[#123640]/80">
                  <LoaderCircle className="size-3.5 animate-spin" strokeWidth={2} aria-hidden />
                  Đang đọc link
                </p>
              ) : linkState === "found" ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[#0B6E63]">
                  <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
                  Đã lấy vị trí từ link
                </p>
              ) : linkState === "approximate" ? (
                <p className="mt-1.5 flex items-start gap-1.5 font-semibold text-[#B93C0A]">
                  <MapPin className="mt-px size-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
                  Vị trí này có thể lệch. Xem ghim trên bản đồ bên dưới và chỉnh lại nếu cần.
                </p>
              ) : null}
            </div>
            {errors.google_maps_url ? (
              <p role="alert" className="mt-1.5 text-xs font-bold text-red-600">
                {errors.google_maps_url}
              </p>
            ) : null}
          </div>

          <div>
            <Label className="font-bold text-xs">Tiêu đề *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Tham quan Hồ Hoàn Kiếm"
              className="brutal-input mt-1"
            />
            {errors.title && (
              <p className="text-red-600 text-xs font-bold mt-0.5">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <Label className="font-bold text-xs">
              Tên địa điểm
            </Label>
            <Input
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="VD: Hồ Hoàn Kiếm"
              className="brutal-input mt-1"
            />
          </div>

          <div>
            <Label className="font-bold text-xs">Danh mục *</Label>
            <Select
              value={category}
              onValueChange={(val) =>
                val && setCategory(val as ItineraryItem["category"])
              }
            >
              <SelectTrigger className="brutal-input mt-1 w-full">
                <SelectValue placeholder="Chọn danh mục">
                  {CATEGORIES.find((cat) => cat.value === category)?.label ??
                    "Chọn danh mục"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="border border-white/70 bg-white/70 rounded-lg">
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    <span className="flex items-center gap-2">
                      <span
                        className={`inline-block w-3 h-3 border border-white/70 ${cat.color}`}
                      />
                      {cat.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="font-bold text-xs flex items-center gap-1.5">
              <Clock size={12} strokeWidth={2.5} />
              Khoảng thời gian đi
            </Label>
            <div
              className="mt-1 flex min-h-11 items-stretch overflow-hidden rounded-xl border border-white/70 bg-white/70 transition-[transform,box-shadow] duration-100 focus-within:translate-x-0.5 focus-within:translate-y-0.5 focus-within:shadow-none"
              role="group"
              aria-label="Khoảng thời gian đi"
            >
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2 py-1.5 sm:px-3">
                <span className="text-[9px] font-bold leading-none text-neutral-500">
                  Bắt đầu
                </span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-sm font-bold text-[#123640] outline-none focus-visible:ring-0"
                />
              </div>
              <div
                className="w-0 shrink-0 self-stretch border-l border-white/70"
                aria-hidden
              />
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2 py-1.5 sm:px-3">
                <span className="text-[9px] font-bold leading-none text-neutral-500">
                  Kết thúc
                </span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-sm font-bold text-[#123640] outline-none focus-visible:ring-0"
                />
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="font-bold text-xs flex items-center gap-1.5">
                <MapPin size={12} strokeWidth={2.5} />
                Chọn vị trí
              </Label>
              {(pickedLat != null || pickedLng != null) && (
                <button
                  type="button"
                  onClick={() => {
                    setPickedLat(null);
                    setPickedLng(null);
                  }}
                  className="text-[10px] font-bold underline decoration-2 underline-offset-2"
                >
                  Bỏ điểm đã chọn
                </button>
              )}
            </div>
            <LocationPickerMap
              mapKey={String(mapPickerKey)}
              latitude={pickedLat}
              longitude={pickedLng}
              onPositionChange={(lat, lng) => {
                setPickedLat(lat);
                setPickedLng(lng);
              }}
              onGeocodePick={(_lat, _lng, displayName) => {
                setLocationName((prev) =>
                  prev.trim() ? prev : displayName
                );
              }}
            />
            {pickedLat != null && pickedLng != null && (
              <p className="text-[10px] font-mono font-bold mt-1 text-neutral-700">
                {pickedLat.toFixed(6)}, {pickedLng.toFixed(6)}
              </p>
            )}
          </div>

          <div>
            <Label className="font-bold text-xs">Mô tả</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú..."
              className="brutal-input mt-1 min-h-[60px]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="brutal-btn-lime w-full py-2.5 mt-2 text-sm disabled:opacity-50"
          >
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
