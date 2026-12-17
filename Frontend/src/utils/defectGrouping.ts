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

export interface SortableRoomGroup {
  floorId: number | null;
  roomId: number | null;
  subRoomId: number | null;
  orderIndex?: number | undefined;
  firstActivityAt?: number | undefined;
  lastActivityAt: number;
}

/**
 * Clusters room-mode cards by parent space `(floorId, roomId)` so sub-rooms
 * (e.g. ห้องน้ำ [ห้องนอน 1], ระเบียง [ห้องนอน 1]) always sit right beneath their
 * parent room (`ห้องนอน 1`).
 *
 * - Between parent clusters: ordered by cluster rank (`desc` = newest/highest orderIndex first,
 *   `asc` = oldest/lowest orderIndex first).
 * - Within a parent cluster: parent standalone room (`subRoomId == null`) always comes first,
 *   followed by sub-rooms in ascending `orderIndex` (tie-break: `firstActivityAt`).
 */
export function sortRoomGroupsByParent<T extends SortableRoomGroup>(
  groups: readonly T[],
  sortOrder: 'asc' | 'desc',
): T[] {
  if (groups.length <= 1) return [...groups];

  const clusters = new Map<
    string,
    {
      items: T[];
      minOrder: number;
      maxOrder: number;
      minFirstAt: number;
      maxLastAt: number;
    }
  >();

  for (const item of groups) {
    const key = `${item.floorId ?? 0}:${item.roomId ?? 0}`;
    const order = item.orderIndex ?? Number.MAX_SAFE_INTEGER;
    const firstAt = item.firstActivityAt ?? Number.MAX_SAFE_INTEGER;
    const lastAt = item.lastActivityAt;

    const existing = clusters.get(key);
    if (!existing) {
      clusters.set(key, {
        items: [item],
        minOrder: order,
        maxOrder: order,
        minFirstAt: firstAt,
        maxLastAt: lastAt,
      });
    } else {
      existing.items.push(item);
      existing.minOrder = Math.min(existing.minOrder, order);
      existing.maxOrder = Math.max(existing.maxOrder, order);
      existing.minFirstAt = Math.min(existing.minFirstAt, firstAt);
      existing.maxLastAt = Math.max(existing.maxLastAt, lastAt);
    }
  }

  const sortedClusters = [...clusters.values()].sort((a, b) => {
    if (sortOrder === 'desc') {
      if (a.maxOrder !== b.maxOrder) return b.maxOrder - a.maxOrder;
      return b.maxLastAt - a.maxLastAt;
    }
    if (a.minOrder !== b.minOrder) return a.minOrder - b.minOrder;
    return a.minFirstAt - b.minFirstAt;
  });

  const result: T[] = [];
  for (const cluster of sortedClusters) {
    cluster.items.sort((a, b) => {
      const aIsSub = a.subRoomId != null;
      const bIsSub = b.subRoomId != null;
      if (aIsSub !== bIsSub) return aIsSub ? 1 : -1;

      const orderA = a.orderIndex ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.orderIndex ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;

      return (a.firstActivityAt ?? Number.MAX_SAFE_INTEGER) - (b.firstActivityAt ?? Number.MAX_SAFE_INTEGER);
    });
    result.push(...cluster.items);
  }

  return result;
}
