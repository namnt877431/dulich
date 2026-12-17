"use client";

import type { TileErrorEvent } from "leaflet";
import { TileLayer } from "react-leaflet";

/** Ô tải qua app bị lỗi thì thử lấy thẳng từ OpenStreetMap một lần. */
function retryDirect({ tile, coords }: TileErrorEvent) {
  if (tile.dataset.retried) return;
  tile.dataset.retried = "1";
  tile.src = `https://tile.openstreetmap.org/${coords.z}/${coords.x}/${coords.y}.png`;
}

/** Nền bản đồ dùng chung cho mọi bản đồ trong app. */
export function BaseTiles() {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      url="/api/tiles/{z}/{x}/{y}"
      eventHandlers={{ tileerror: retryDirect }}
    />
  );
}
