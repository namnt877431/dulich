/**
 * Link chia sẻ từ app Google Maps trên điện thoại không có tọa độ, chỉ có tên, địa chỉ và
 * mã địa điểm `ftid=0x<ô>:0x<mã>`. Nửa đầu là mã ô S2, giải ra được vùng chứa địa điểm.
 * Đo trên 36 link quán ở Đà Nẵng: lệch trung vị 2,4 km, xa nhất 6,2 km. Chỉ đủ để chọn đúng
 * chi nhánh, đúng thành phố; không được dùng làm vị trí ghim.
 */
const FEATURE_ID = /(?:ftid=|!1s)(0x[0-9a-f]{12,16})(?::|%3a)0x[0-9a-f]+/i;

const POS_TO_IJ = [
  [0, 1, 3, 2],
  [0, 2, 3, 1],
  [3, 2, 0, 1],
  [3, 1, 0, 2],
];
const POS_TO_ORIENTATION = [1, 0, 0, 3];

function cellCenter(id: bigint): { lat: number; lng: number } | null {
  const face = Number(id >> BigInt(61));
  if (face > 5) return null;

  let orientation = face & 1;
  let i = 0;
  let j = 0;
  for (let level = 29; level >= 0; level--) {
    const pos = Number((id >> BigInt(2 * level + 1)) & BigInt(3));
    const ij = POS_TO_IJ[orientation][pos];
    i = i * 2 + (ij >> 1);
    j = j * 2 + (ij & 1);
    orientation ^= POS_TO_ORIENTATION[pos];
  }

  const toPlane = (n: number) => {
    const s = (n + 0.5) / 2 ** 30;
    return s >= 0.5 ? (4 * s * s - 1) / 3 : (1 - 4 * (1 - s) * (1 - s)) / 3;
  };
  const u = toPlane(i);
  const v = toPlane(j);
  const [x, y, z] = [
    [1, u, v],
    [-u, 1, v],
    [-u, -v, 1],
    [-1, -v, -u],
    [v, -1, -u],
    [v, u, -1],
  ][face];
  const deg = 180 / Math.PI;
  return { lat: Math.atan2(z, Math.hypot(x, y)) * deg, lng: Math.atan2(y, x) * deg };
}

export function approxLatLngFromMapsUrl(url: string): { lat: number; lng: number } | null {
  const hex = url.match(FEATURE_ID)?.[1];
  // Mã ô S2 luôn đủ 64 bit; ngắn hơn là bị lược số 0 ở đầu nên vẫn đọc đúng
  return hex ? cellCenter(BigInt(hex)) : null;
}
