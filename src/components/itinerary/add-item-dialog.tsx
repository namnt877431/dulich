"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardPaste, LoaderCircle, MapPin, Plus } from "lucide-react";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  ChoiceChips,
  FieldError,
  fieldClass,
  FormAlert,
  FormField,
  textareaClass,
} from "@/components/ui/form-kit";
import { useTrip } from "@/components/trips/trip-data";
import { cn } from "@/lib/utils";
import { getDayDateLabel } from "@/lib/utils/time-status";
import { placeCategory } from "@/lib/constants/categories";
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

const CATEGORIES = ["activity", "food", "transport", "accommodation", "other"].map((value) => ({
  value,
  ...placeCategory(value),
}));

const textButton =
  "inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#9E340A]";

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
      signal: AbortSignal.timeout(13_000),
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
      error: "Chưa tìm được vị trí của nơi này. Chọn điểm trên bản đồ.",
    };
  } catch {
    return { url, error: "Chưa đọc được link. Thử dán lại, hoặc chọn điểm trên bản đồ." };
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

export function AddItemDialog({ open, onOpenChange, ...form }: AddItemDialogProps) {
  const { trip } = useTrip();
  const [saving, setSaving] = useState(false);
  const day = form.editItem?.day_number ?? form.dayNumber;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && saving) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.editItem ? "Sửa mục" : "Thêm mục"}</DialogTitle>
          <DialogDescription>
            Ngày {day}, {getDayDateLabel(day, trip.start_date)}
          </DialogDescription>
        </DialogHeader>
        {/* Nội dung hộp thoại được gỡ khi đóng, nên mỗi lần mở là một biểu mẫu mới */}
        <ItemForm {...form} saving={saving} setSaving={setSaving} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

const isLink = (value: string) => /https?:\/\//i.test(value) || isGoogleMapsRelatedUrl(value);

function ItemForm({
  tripId,
  dayNumber,
  sortOrder,
  editItem,
  onSaved,
  saving,
  setSaving,
  onDone,
}: Omit<AddItemDialogProps, "open" | "onOpenChange"> & {
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(editItem?.title ?? "");
  const [description, setDescription] = useState(editItem?.description ?? "");
  const [notesOpen, setNotesOpen] = useState(!!editItem?.description);
  const [locationName, setLocationName] = useState(editItem?.location_name ?? "");
  const [category, setCategory] = useState<ItineraryItem["category"]>(editItem?.category ?? "activity");
  const [startTime, setStartTime] = useState(editItem?.start_time ?? "");
  const [endTime, setEndTime] = useState(editItem?.end_time ?? "");
  const [googleMapsLink, setGoogleMapsLink] = useState(editItem?.google_maps_url ?? "");
  const [pickedLat, setPickedLat] = useState<number | null>(editItem?.latitude ?? null);
  const [pickedLng, setPickedLng] = useState<number | null>(editItem?.longitude ?? null);
  /** Chữ trong ô địa điểm: tên để tìm, hoặc link Google Maps */
  const [query, setQuery] = useState(editItem?.latitude == null ? (editItem?.google_maps_url ?? "") : "");
  const [linkState, setLinkState] = useState<"idle" | "reading" | "found" | "approximate">("idle");
  /** Link mà vị trí đang chọn được lấy từ đó: lưu lại không cần đọc lần nữa, và không đè điểm đã chỉnh tay */
  const readLink = useRef(editItem?.google_maps_url ?? "");
  /** Tên do app tự điền: đổi nơi khác thì được thay, còn tên người dùng gõ thì giữ */
  const autoTitle = useRef("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  /** Bản đồ chỉ hiện khi có điểm để xem hoặc khi cần chấm tay */
  const [mapOpen, setMapOpen] = useState(false);

  const hasPoint = pickedLat != null && pickedLng != null;
  const mapVisible = hasPoint || mapOpen || !!errors.google_maps_url;

  function suggestTitle(name: string) {
    const last = autoTitle.current;
    autoTitle.current = name;
    setTitle((prev) => (!prev.trim() || prev === last ? name : prev));
  }

  useEffect(() => {
    if (pickedLat == null || pickedLng == null) return;
    let alive = true;
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(
          `/api/reverse-geocode?lat=${encodeURIComponent(String(pickedLat))}&lon=${encodeURIComponent(String(pickedLng))}`
        );
        const name = ((await r.json()) as { displayName?: string | null }).displayName;
        if (alive && typeof name === "string" && name.trim()) {
          setLocationName((prev) => (prev.trim() ? prev : name.trim()));
        }
      } catch {
        /* bỏ qua */
      }
    }, 550);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [pickedLat, pickedLng]);

  /** Bỏ nơi đang chọn để tìm nơi khác */
  function clearPlace() {
    setPickedLat(null);
    setPickedLng(null);
    setLocationName("");
    setMapOpen(false);
    setQuery("");
    handleLinkChange("");
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    handleLinkChange(isLink(value) ? value : "");
  }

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
      suggestTitle(name);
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
      editItem
        ? await updateItineraryItemAction(editItem.id, result.data)
        : await createItineraryItemAction(tripId, result.data);

    if (error) {
      setErrors({ form: error.message });
      setSaving(false);
      return;
    }

    setSaving(false);
    onSaved();
    onDone();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-4">
      <section aria-label="Địa điểm">
        <LocationPickerMap
          mapVisible={mapVisible}
          searchVisible={!hasPoint}
          query={query}
          onQueryChange={handleQueryChange}
          isLink={isLink}
          searchAction={
            <button
              type="button"
              aria-label="Dán link Google Maps"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  if (text) handleQueryChange(text);
                } catch {
                  setErrors((prev) => ({
                    ...prev,
                    paste: "Trình duyệt không cho đọc bộ nhớ tạm. Chạm giữ vào ô rồi chọn Dán.",
                  }));
                }
              }}
              className="brutal-btn min-h-12 shrink-0 gap-1.5 px-4 text-sm"
            >
              <ClipboardPaste className="size-4" strokeWidth={2} aria-hidden />
              Dán
            </button>
          }
          latitude={pickedLat}
          longitude={pickedLng}
          onPositionChange={(lat, lng) => {
            setPickedLat(lat);
            setPickedLng(lng);
          }}
          onGeocodePick={(_lat, _lng, displayName) => {
            setLocationName(displayName);
            suggestTitle(displayName.split(",")[0].trim());
          }}
        />
        <FieldError>{errors.google_maps_url || errors.paste}</FieldError>
        <div role="status" className="text-sm">
          {linkState === "reading" ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-[#123640]/80">
              <LoaderCircle className="size-4 animate-spin" strokeWidth={2} aria-hidden />
              Đang đọc link
            </p>
          ) : linkState === "approximate" && hasPoint ? (
            <p className="mt-1.5 flex items-start gap-1.5 font-semibold text-[#B93C0A]">
              <MapPin className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} aria-hidden />
              Vị trí này có thể lệch. Chạm vào bản đồ để chỉnh ghim nếu cần.
            </p>
          ) : null}
        </div>
        {hasPoint ? (
          <div className="mt-2 flex items-center gap-2">
            <input
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              aria-label="Địa chỉ hoặc tên địa điểm"
              placeholder="Địa chỉ"
              className={fieldClass}
            />
            <button type="button" onClick={clearPlace} className="brutal-btn min-h-12 shrink-0 px-4 text-sm">
              Đổi nơi
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setMapOpen((v) => !v)} className={cn(textButton, "mt-0.5")}>
            <MapPin className="size-4" strokeWidth={2} aria-hidden />
            {mapOpen ? "Ẩn bản đồ" : "Chấm trên bản đồ"}
          </button>
        )}
      </section>

      <FormField id="item-title" label="Tên hiện trong lịch" error={errors.title}>
        <input
          id="item-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="VD: Tham quan Hồ Hoàn Kiếm"
          aria-invalid={errors.title ? true : undefined}
          className={fieldClass}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField id="item-start" label="Bắt đầu" error={errors.start_time}>
          <input
            id="item-start"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className={fieldClass}
          />
        </FormField>
        <FormField id="item-end" label="Kết thúc" error={errors.end_time}>
          <input
            id="item-end"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className={fieldClass}
          />
        </FormField>
      </div>

      <ChoiceChips
        tiles
        legend="Danh mục"
        name="item-category"
        options={CATEGORIES}
        selected={(v) => v === category}
        onToggle={(v) => setCategory(v as ItineraryItem["category"])}
      />

      {notesOpen ? (
        <FormField id="item-notes" label="Ghi chú">
          <textarea
            id="item-notes"
            autoFocus={!editItem}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className={textareaClass}
          />
        </FormField>
      ) : (
        <button type="button" onClick={() => setNotesOpen(true)} className={cn(textButton, "-mt-2")}>
          <Plus className="size-4" strokeWidth={2.5} aria-hidden />
          Thêm ghi chú
        </button>
      )}

      <FormAlert>{errors.form}</FormAlert>

      <DialogActions>
        <button
          type="submit"
          disabled={saving}
          className="brutal-btn-lime min-h-12 w-full text-base disabled:opacity-60"
        >
          {saving ? "Đang lưu" : editItem ? "Lưu" : "Thêm vào lịch"}
        </button>
      </DialogActions>
    </form>
  );
}
