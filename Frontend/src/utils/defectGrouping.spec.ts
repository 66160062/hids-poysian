import { describe, it, expect } from 'vitest';
import {
  countUniqueSpaces,
  formatSpaceTitle,
  getFloorGroupKey,
  getRoomGroupKey,
  getSeverityGroupKey,
  getSpaceKey,
  sortRoomGroupsByParent,
  type SortableRoomGroup,
  type SpaceLocationLike,
} from './defectGrouping';

describe('defectGrouping', () => {
  const floor2 = { floorId: 2, label: 'ชั้น 2', labelEn: 'Floor 2' };
  const floor1 = { floorId: 1, label: 'ชั้น 1', labelEn: 'Floor 1' };
  const bed1 = { roomId: 10, roomName: 'ห้องนอน 1', roomNameEn: 'Bedroom 1' };
  const bed2 = { roomId: 11, roomName: 'ห้องนอน 2', roomNameEn: 'Bedroom 2' };
  const standaloneBath = { roomId: 12, roomName: 'ห้องน้ำ', roomNameEn: 'Bathroom' };
  const subBath = { subRoomId: 5, roomName: 'ห้องน้ำ', roomNameEn: 'Bathroom' };

  it('separates bathrooms in Bedroom 1 vs Bedroom 2 and standalone bathroom on same floor', () => {
    const bathInBed1: SpaceLocationLike = { floor: floor2, room: bed1, subRoom: subBath };
    const bathInBed2: SpaceLocationLike = { floor: floor2, room: bed2, subRoom: subBath };
    const standalone: SpaceLocationLike = { floor: floor2, room: standaloneBath, subRoom: null };

    expect(getSpaceKey(bathInBed1)).toBe('2:10:5');
    expect(getSpaceKey(bathInBed2)).toBe('2:11:5');
    expect(getSpaceKey(standalone)).toBe('2:12:0');

    expect(getRoomGroupKey(bathInBed1)).toBe('room__2__10__5');
    expect(getRoomGroupKey(bathInBed2)).toBe('room__2__11__5');
    expect(getRoomGroupKey(standalone)).toBe('room__2__12__0');
    expect(new Set([getRoomGroupKey(bathInBed1), getRoomGroupKey(bathInBed2), getRoomGroupKey(standalone)]).size).toBe(3);
  });

  it('counts 4 unique spaces for the Bedroom 1 / Bedroom 2 + en-suite bathrooms scenario', () => {
    const defects: SpaceLocationLike[] = [
      { floor: floor2, room: bed1, subRoom: null },
      { floor: floor2, room: bed1, subRoom: null },
      { floor: floor2, room: bed1, subRoom: subBath },
      { floor: floor2, room: bed2, subRoom: subBath },
      { floor: floor2, room: bed2, subRoom: null },
    ];
    expect(countUniqueSpaces(defects)).toBe(4);
  });

  it('counts same room on different floors as separate spaces and ignores empty locations', () => {
    const defects: SpaceLocationLike[] = [
      { floor: floor1, room: standaloneBath, subRoom: null },
      { floor: floor2, room: standaloneBath, subRoom: null },
      { floor: null, room: null, subRoom: null },
      {},
    ];
    expect(countUniqueSpaces(defects)).toBe(2);
  });

  it('formats space titles as "subRoom (room)" when both exist, localized by locale', () => {
    const bathInBed1: SpaceLocationLike = { floor: floor2, room: bed1, subRoom: subBath };
    const bed1Only: SpaceLocationLike = { floor: floor2, room: bed1, subRoom: null };
    const subOnly: SpaceLocationLike = { floor: floor2, room: null, subRoom: subBath };
    const empty: SpaceLocationLike = { floor: floor2, room: null, subRoom: null };

    expect(formatSpaceTitle(bathInBed1, 'th-TH', 'ไม่ระบุห้อง')).toBe('ห้องน้ำ (ห้องนอน 1)');
    expect(formatSpaceTitle(bathInBed1, 'en-US', 'Unspecified')).toBe('Bathroom (Bedroom 1)');
    expect(formatSpaceTitle(bed1Only, 'th-TH', 'ไม่ระบุห้อง')).toBe('ห้องนอน 1');
    expect(formatSpaceTitle(bed1Only, 'en-US', 'Unspecified')).toBe('Bedroom 1');
    expect(formatSpaceTitle(subOnly, 'th-TH', 'ไม่ระบุห้อง')).toBe('ห้องน้ำ');
    expect(formatSpaceTitle(empty, 'th-TH', 'ไม่ระบุห้อง')).toBe('ไม่ระบุห้อง');
  });

  it('builds floor and severity group keys deterministically', () => {
    expect(getFloorGroupKey({ floor: floor2 })).toBe('floor__2');
    expect(getFloorGroupKey({ floor: null })).toBe('floor__0');
    expect(getSeverityGroupKey('Major')).toBe('severity__Major');
    expect(getSeverityGroupKey(null)).toBe('severity__unknown');
  });

  describe('sortRoomGroupsByParent', () => {
    interface TestGroup extends SortableRoomGroup {
      id: string;
    }

    it('keeps sub-rooms directly beneath their parent room while respecting desc/asc cluster order', () => {
      const items: TestGroup[] = [
        { id: 'bed1', floorId: 2, roomId: 10, subRoomId: null, orderIndex: 1, firstActivityAt: 100, lastActivityAt: 100 },
        { id: 'bed2', floorId: 2, roomId: 11, subRoomId: null, orderIndex: 2, firstActivityAt: 200, lastActivityAt: 200 },
        { id: 'bed1-bath', floorId: 2, roomId: 10, subRoomId: 5, orderIndex: 3, firstActivityAt: 300, lastActivityAt: 300 },
        { id: 'bed2-bath', floorId: 2, roomId: 11, subRoomId: 5, orderIndex: 4, firstActivityAt: 400, lastActivityAt: 400 },
        { id: 'bed1-balcony', floorId: 2, roomId: 10, subRoomId: 6, orderIndex: 5, firstActivityAt: 500, lastActivityAt: 500 },
      ];

      // desc: bed1 cluster has maxOrder=5, bed2 cluster has maxOrder=4
      expect(sortRoomGroupsByParent(items, 'desc').map((x) => x.id)).toEqual([
        'bed1',
        'bed1-bath',
        'bed1-balcony',
        'bed2',
        'bed2-bath',
      ]);

      // asc: bed1 cluster has minOrder=1, bed2 cluster has minOrder=2
      expect(sortRoomGroupsByParent(items, 'asc').map((x) => x.id)).toEqual([
        'bed1',
        'bed1-bath',
        'bed1-balcony',
        'bed2',
        'bed2-bath',
      ]);
    });

    it('keeps sub-room-only clusters intact and separates same roomId across different floors', () => {
      const items: TestGroup[] = [
        { id: 'f1-bed1', floorId: 1, roomId: 10, subRoomId: null, orderIndex: 1, firstActivityAt: 100, lastActivityAt: 100 },
        { id: 'f2-bed2-bath', floorId: 2, roomId: 11, subRoomId: 5, orderIndex: 2, firstActivityAt: 200, lastActivityAt: 200 },
        { id: 'f2-bed1-bath', floorId: 2, roomId: 10, subRoomId: 5, orderIndex: 3, firstActivityAt: 300, lastActivityAt: 300 },
      ];

      expect(sortRoomGroupsByParent(items, 'desc').map((x) => x.id)).toEqual([
        'f2-bed1-bath',
        'f2-bed2-bath',
        'f1-bed1',
      ]);
      expect(sortRoomGroupsByParent(items, 'asc').map((x) => x.id)).toEqual([
        'f1-bed1',
        'f2-bed2-bath',
        'f2-bed1-bath',
      ]);
    });
  });
});
