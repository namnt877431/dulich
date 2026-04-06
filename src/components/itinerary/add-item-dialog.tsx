"use client";

import { useState, useEffect } from "react";
import { MapPin, ClipboardPaste, Clock } from "lucide-react";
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
import { createClient } from "@/lib/supabase/client";
import type { ItineraryItem } from "@/lib/types/database";
import {
  isGoogleMapsRelatedUrl,
  normalizeGoogleMapsInput,
  parseGoogleMapsUrl,
} from "@/lib/utils/google-maps";
import { LocationPickerMap } from "@/components/map/location-picker-map";

const CATEGORIES = [
  { value: "activity", label: "Hoạt động", color: "bg-[#A3E635]" },
  { value: "transport", label: "Di chuyển", color: "bg-[#60A5FA]" },
  { value: "accommodation", label: "Chỗ ở", color: "bg-[#FB923C]" },
  { value: "food", label: "Ẩm thực", color: "bg-[#F472B6]" },
  { value: "other", label: "Khác", color: "bg-gray-300" },
] as const;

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setSaving(true);

    const rawInputUrl = googleMapsLink.trim();
    let normalizedUrl: string | null = rawInputUrl
      ? normalizeGoogleMapsInput(rawInputUrl)
      : null;

    if (normalizedUrl && normalizedUrl !== googleMapsLink.trim()) {
      setGoogleMapsLink(normalizedUrl);
    }

    const hasMapPick =
      pickedLat !== null &&
      pickedLng !== null &&
      Number.isFinite(pickedLat) &&
      Number.isFinite(pickedLng);

    let finalLatitude: number | null = hasMapPick ? pickedLat : null;
    let finalLongitude: number | null = hasMapPick ? pickedLng : null;
    let finalLocationName = locationName;

    if (normalizedUrl) {
      if (!isGoogleMapsRelatedUrl(normalizedUrl)) {
        setErrors((prev) => ({
          ...prev,
          google_maps_url:
            "Không thể lấy tọa độ. Hãy dùng link chia sẻ Google Maps.",
        }));
        setSaving(false);
        return;
      }

      const locallyParsed = parseGoogleMapsUrl(normalizedUrl);

      if (locallyParsed) {
        finalLatitude = parseFloat(locallyParsed.latitude);
        finalLongitude = parseFloat(locallyParsed.longitude);
        setPickedLat(finalLatitude);
        setPickedLng(finalLongitude);
        if (locallyParsed.placeName && !finalLocationName) {
          finalLocationName = locallyParsed.placeName;
        }
      } else {
        try {
          const res = await fetch("/api/resolve-maps-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: normalizedUrl, mode: "strictFast" }),
            signal: AbortSignal.timeout(3_500),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            latitude?: string;
            longitude?: string;
            placeName?: string | null;
            resolvedUrl?: string;
            reason?: string;
          };

          if (data.resolvedUrl && typeof data.resolvedUrl === "string") {
            normalizedUrl = data.resolvedUrl;
            setGoogleMapsLink(data.resolvedUrl);
          }

          if (
            data.ok === true &&
            data.latitude &&
            data.longitude &&
            Number.isFinite(parseFloat(data.latitude)) &&
            Number.isFinite(parseFloat(data.longitude))
          ) {
            finalLatitude = parseFloat(data.latitude);
            finalLongitude = parseFloat(data.longitude);
            setPickedLat(finalLatitude);
            setPickedLng(finalLongitude);
            if (data.placeName && !finalLocationName) {
              finalLocationName = data.placeName;
            }
          } else if (!hasMapPick) {
            setErrors((prev) => ({
              ...prev,
              google_maps_url:
                data.reason === "timeout"
                  ? "Hết thời gian đọc link Google (3s). Chọn điểm trên bản đồ bên dưới hoặc thử link khác."
                  : "Link Google không có tọa độ tách được trực tiếp (không đoán). Chọn điểm trên bản đồ bên dưới.",
            }));
            setSaving(false);
            return;
          }
        } catch (err) {
          const isAbort =
            err instanceof Error &&
            (err.name === "AbortError" || err.name === "TimeoutError");
          if (!hasMapPick) {
            setErrors((prev) => ({
              ...prev,
              google_maps_url: isAbort
                ? "Hết thời gian đọc link Google. Chọn điểm trên bản đồ bên dưới."
                : "Không đọc được link Google. Chọn điểm trên bản đồ bên dưới.",
            }));
            setSaving(false);
            return;
          }
        }
      }
    }

    const data = {
      title,
      description: description || undefined,
      location_name: finalLocationName || undefined,
      category,
      start_time: startTime || null,
      end_time: endTime || null,
      latitude: finalLatitude,
      longitude: finalLongitude,
      google_maps_url: normalizedUrl,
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

    const supabase = createClient();

    if (isEdit && editItem) {
      const { error } = await supabase
        .from("itinerary_items")
        .update({
          ...result.data,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editItem.id);

      if (error) {
        setErrors({ title: error.message });
        setSaving(false);
        return;
      }
    } else {
      const { error } = await supabase.from("itinerary_items").insert({
        ...result.data,
        trip_id: tripId,
      });

      if (error) {
        setErrors({ title: error.message });
        setSaving(false);
        return;
      }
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
      <DialogContent className="min-w-0 max-h-[90vh] overflow-y-auto overflow-x-hidden border-[3px] border-black brutal-shadow-lg bg-white sm:max-w-lg rounded-none">
        <DialogHeader>
          <DialogTitle className="brutal-heading text-xl">
            {isEdit ? "SỬA MỤC" : "THÊM MỤC"}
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
            <Label className="font-black uppercase text-xs">Tiêu đề *</Label>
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
            <Label className="font-black uppercase text-xs">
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
            <Label className="font-black uppercase text-xs">Danh mục *</Label>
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
              <SelectContent className="border-2 border-black bg-white">
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    <span className="flex items-center gap-2">
                      <span
                        className={`inline-block w-3 h-3 border border-black ${cat.color}`}
                      />
                      {cat.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="font-black uppercase text-xs flex items-center gap-1.5">
              <Clock size={12} strokeWidth={2.5} />
              Khoảng thời gian đi
            </Label>
            <div
              className="mt-1 flex min-h-11 items-stretch overflow-hidden rounded-none border-2 border-black bg-white shadow-[2px_2px_0_0_#000] transition-[transform,box-shadow] duration-100 focus-within:translate-x-0.5 focus-within:translate-y-0.5 focus-within:shadow-none"
              role="group"
              aria-label="Khoảng thời gian đi"
            >
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2 py-1.5 sm:px-3">
                <span className="text-[9px] font-black uppercase leading-none text-neutral-500">
                  Bắt đầu
                </span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-sm font-black text-black outline-none focus-visible:ring-0"
                />
              </div>
              <div
                className="w-0 shrink-0 self-stretch border-l-2 border-black"
                aria-hidden
              />
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2 py-1.5 sm:px-3">
                <span className="text-[9px] font-black uppercase leading-none text-neutral-500">
                  Kết thúc
                </span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-sm font-black text-black outline-none focus-visible:ring-0"
                />
              </div>
            </div>
          </div>

          <div>
            <Label className="font-black uppercase text-xs flex items-center gap-1.5">
              <MapPin size={12} strokeWidth={2.5} />
              Link Google Maps (tuỳ chọn)
            </Label>
            <div className="flex gap-2 mt-1">
              <Input
                value={googleMapsLink}
                onChange={(e) => {
                  setGoogleMapsLink(e.target.value);
                }}
                placeholder="https://maps.google.com/..."
                className="brutal-input flex-1"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) {
                      setGoogleMapsLink(text);
                      setErrors((prev) => ({ ...prev, google_maps_url: "" }));
                    }
                  } catch {
                    setErrors((prev) => ({
                      ...prev,
                      google_maps_url:
                        "Không đọc được nội dung clipboard. Hãy dán thủ công (Ctrl+V).",
                    }));
                  }
                }}
                className="brutal-btn px-3 py-1.5 text-xs flex items-center gap-1 border-2 bg-[#60A5FA] text-black"
              >
                <ClipboardPaste size={14} strokeWidth={2.5} />
                DÁN LINK
              </button>
            </div>
            {errors.google_maps_url && (
              <p className="text-red-600 text-xs font-bold mt-0.5">
                {errors.google_maps_url}
              </p>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="font-black uppercase text-xs flex items-center gap-1.5">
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
                  className="text-[10px] font-black uppercase underline decoration-2 underline-offset-2"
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
            <Label className="font-black uppercase text-xs">Mô tả</Label>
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
            {saving ? "ĐANG LƯU..." : "LƯU"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
