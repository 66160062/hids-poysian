export interface SpaceLocationLike {
  floor?: {
    floorId?: number | null | undefined;
    label?: string | null | undefined;
    labelEn?: string | null | undefined;
  } | null | undefined;
  room?: {
    roomId?: number | null | undefined;
    roomName?: string | null | undefined;
    roomNameEn?: string | null | undefined;
  } | null | undefined;
  subRoom?: {
    subRoomId?: number | null | undefined;
    roomName?: string | null | undefined;
    roomNameEn?: string | null | undefined;
  } | null | undefined;
}

function pickLocalized(
  th: string | null | undefined,
  en: string | null | undefined,
  locale: string,
): string {
  if (locale.startsWith('en') && en) return en;
  return th || en || '';
}

/**
 * Canonical ID-based key for a physical inspected space:
 * floor + parent room + sub-room. Never depends on display labels or locale.
 */
export function getSpaceKey(loc: SpaceLocationLike): string {
  return `${loc.floor?.floorId ?? 0}:${loc.room?.roomId ?? 0}:${loc.subRoom?.subRoomId ?? 0}`;
}

export function getRoomGroupKey(loc: SpaceLocationLike): string {
  return `room__${loc.floor?.floorId ?? 0}__${loc.room?.roomId ?? 0}__${loc.subRoom?.subRoomId ?? 0}`;
}

export function getFloorGroupKey(loc: SpaceLocationLike): string {
  return `floor__${loc.floor?.floorId ?? 0}`;
}

export function getSeverityGroupKey(severity?: string | null): string {
  return `severity__${severity || 'unknown'}`;
}

/**
 * Display title for an inspected space:
 * - When both sub-room and parent room exist: `${subName} (${roomName})` (e.g. `ห้องน้ำ (ห้องนอน 1)`).
 * - Otherwise: `subName || roomName || unspecifiedLabel`.
 */
export function formatSpaceTitle(
  loc: SpaceLocationLike,
  locale = 'th-TH',
  unspecifiedLabel = '-',
): string {
  const roomName = loc.room ? pickLocalized(loc.room.roomName, loc.room.roomNameEn, locale).trim() : '';
  const subName = loc.subRoom ? pickLocalized(loc.subRoom.roomName, loc.subRoom.roomNameEn, locale).trim() : '';

  if (subName && roomName) return `${subName} (${roomName})`;
  return subName || roomName || unspecifiedLabel;
}

/**
 * Counts distinct physical spaces `(floorId, roomId, subRoomId)` among items
 * that have at least one location ID present.
 */
export function countUniqueSpaces(list: SpaceLocationLike[]): number {
  const keys = new Set<string>();
  for (const item of list) {
    if (
      item.floor?.floorId != null ||
      item.room?.roomId != null ||
      item.subRoom?.subRoomId != null
    ) {
      keys.add(getSpaceKey(item));
    }
  }
  return keys.size;
}
