import {
  vietmapAutocomplete,
  vietmapPlace,
  type VietmapSuggestion,
} from "@/lib/services/vietmap";

/**
 * Tìm vị trí cho link chia sẻ từ app Google Maps: chỉ có "tên, địa chỉ" và vùng gần đúng.
 * Một kết quả chỉ được nhận khi khớp tên và nằm trong vùng, không thì thà để người dùng tự chọn.
 */

type Point = { lat: number; lng: number };

export type SharedPlace = Point & {
  /** Nhiều chi nhánh cùng tên, hoặc chỉ khớp địa chỉ: cần người dùng nhìn lại */
  approximate: boolean;
};

/** Đo trên 36 link quán ở Đà Nẵng: mã địa điểm lệch xa nhất 6,2 km. */
const AREA_KM = 8;
const MAX_LOOKUPS = 3;
const SAME_SPOT_KM = 0.3;

function words(text: string): Set<string> {
  return new Set(
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f'’]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
  );
}

function share(of: Set<string>, within: Set<string>): number {
  if (of.size === 0) return 0;
  let hit = 0;
  for (const w of of) if (within.has(w)) hit++;
  return hit / of.size;
}

/** 0 = khác nơi. Càng cao càng chắc là cùng một nơi. */
export function nameMatch(wanted: string, name: string, address: string): number {
  const want = words(wanted);
  const got = words(name);
  const forward = share(want, got);
  if (forward >= 0.85) return forward;
  // Tên trên Google hay kèm khẩu hiệu ("… - Healthy Vegan Restaurant"), còn bên kia chèn tên thành phố
  const known = new Set([...want, ...words(address)]);
  if (got.size >= 3 && share(got, known) >= 0.85 && forward >= 0.4) return forward;
  return 0;
}

export function distanceKm(a: Point, b: Point): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export async function findSharedPlace(
  text: string,
  area: Point | null,
  signal?: AbortSignal
): Promise<SharedPlace | null> {
  const [name, ...rest] = text.split(",").map((s) => s.trim());
  const address = rest.join(", ");
  const opts = { signal, focus: area ?? undefined };
  const inArea = (p: Point) => !area || distanceKm(area, p) <= AREA_KM;

  const lists = await Promise.all([
    vietmapAutocomplete(text, opts),
    address ? vietmapAutocomplete(name, opts) : [],
  ]);
  const seen = new Set<string>();
  const addressWords = words(address);
  const ranked = lists
    .flat()
    .filter((h) => !seen.has(h.refId) && seen.add(h.refId))
    .map((hit: VietmapSuggestion) => ({
      hit,
      match: nameMatch(name, hit.name, hit.address),
      street: share(addressWords, words(hit.displayName)),
    }))
    .filter((c) => c.match > 0)
    .sort((a, b) => b.match + b.street - (a.match + a.street))
    .slice(0, MAX_LOOKUPS);

  const found = (
    await Promise.all(
      ranked.map(async (c) => {
        const place = await vietmapPlace(c.hit.refId, { signal });
        return place && inArea(place) ? { ...c, place } : null;
      })
    )
  ).filter((c) => c != null);

  if (found.length > 0) {
    const [best, ...others] = found;
    const rival = others.some(
      (o) =>
        distanceKm(best.place, o.place) > SAME_SPOT_KM &&
        o.match + o.street >= best.match + best.street - 0.1
    );
    return {
      lat: best.place.lat,
      lng: best.place.lng,
      approximate: rival || best.match < 0.6,
    };
  }

  // Không có quán này trên Vietmap: thử đúng số nhà trong địa chỉ
  if (/\d/.test(rest[0] ?? "")) {
    const [hit] = await vietmapAutocomplete(address, opts);
    if (hit && share(words(rest[0]), words(hit.displayName)) >= 0.85) {
      const place = await vietmapPlace(hit.refId, { signal });
      if (place && inArea(place)) return { lat: place.lat, lng: place.lng, approximate: true };
    }
  }
  return null;
}
