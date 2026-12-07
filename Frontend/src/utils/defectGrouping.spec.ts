import { describe, it, expect } from 'vitest';
import {
  countUniqueSpaces,
  formatSpaceTitle,
  getFloorGroupKey,
  getRoomGroupKey,
  getSeverityGroupKey,
  getSpaceKey,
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
});
