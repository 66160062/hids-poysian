import {
  REPORT_THUMB_WIDTH,
  SCREEN_THUMB_WIDTH,
  StorageService,
} from './storage.service';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';

type MockBucket = {
  upload: jest.Mock;
  remove: jest.Mock;
  list: jest.Mock;
  download: jest.Mock;
  getPublicUrl: jest.Mock;
};

// client ที่ createClient mock คืนมาเป็น any — ห่อให้มีชนิดจะได้ไม่ต้องแตะ any ทุกบรรทัด
const mockBucket = (): MockBucket => {
  const client = (createClient as jest.Mock).mock.results[0].value as {
    storage: { from: () => MockBucket };
  };
  return client.storage.from();
};

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StorageService();
  });

  describe('isOwnPublicUrl', () => {
    const original = process.env.SUPABASE_URL;
    afterEach(() => {
      process.env.SUPABASE_URL = original;
    });

    it('accepts files in our bucket on our Supabase host', () => {
      process.env.SUPABASE_URL = 'https://project.supabase.co';
      expect(
        StorageService.isOwnPublicUrl(
          'https://project.supabase.co/storage/v1/object/public/hids-uploads/defects/a.webp',
        ),
      ).toBe(true);
    });

    it('rejects another host that merely contains the bucket path (open redirect)', () => {
      process.env.SUPABASE_URL = 'https://project.supabase.co';
      for (const url of [
        'https://evil.com/storage/v1/object/public/hids-uploads/x.webp',
        'https://project.supabase.co.evil.com/storage/v1/object/public/hids-uploads/x.webp',
        'https://evil.com/?u=https://project.supabase.co/storage/v1/object/public/hids-uploads/x.webp',
        'javascript:alert(1)//storage/v1/object/public/hids-uploads/',
        'not a url',
      ]) {
        expect(StorageService.isOwnPublicUrl(url)).toBe(false);
      }
    });

    it('fails closed when SUPABASE_URL is not configured', () => {
      delete process.env.SUPABASE_URL;
      expect(
        StorageService.isOwnPublicUrl(
          'https://project.supabase.co/storage/v1/object/public/hids-uploads/a.webp',
        ),
      ).toBe(false);
    });
  });

  describe('uploadImage', () => {
    it('re-encodes a large or non-webp image to webp before uploading', async () => {
      (sharp as unknown as jest.Mock).mockReturnValue({
        metadata: jest.fn().mockResolvedValue({
          width: 4000,
          height: 3000,
          format: 'png',
        }),
        rotate: jest.fn().mockReturnThis(),
        resize: jest.fn().mockReturnThis(),
        webp: jest.fn().mockReturnThis(),
        toBuffer: jest.fn().mockResolvedValue(Buffer.from('resized')),
      });

      const url = await service.uploadImage(Buffer.from('original'), 'defects');

      expect(url).toBe('https://example.com/mock.jpg');
      const client = (createClient as jest.Mock).mock.results[0].value;
      expect(client.storage.from().upload).toHaveBeenCalledWith(
        expect.stringMatching(/^defects\/test-uuid\.webp$/),
        Buffer.from('resized'),
        { contentType: 'image/webp', cacheControl: '31536000', upsert: false },
      );
    });

    it('passes a small, already-webp image straight through without re-encoding', async () => {
      const original = Buffer.alloc(100, 1);
      (sharp as unknown as jest.Mock).mockReturnValue({
        metadata: jest.fn().mockResolvedValue({
          width: 800,
          height: 600,
          format: 'webp',
        }),
      });

      await service.uploadImage(original, 'defects');

      const client = (createClient as jest.Mock).mock.results[0].value;
      expect(client.storage.from().upload).toHaveBeenCalledWith(
        expect.any(String),
        original,
        expect.anything(),
      );
    });
  });

  // รูปย่อสำหรับฝังในรายงาน PDF — ต้นฉบับ 1920px ทำให้ไฟล์ใหญ่เกินเพดานอัปโหลดของ Storage
  describe('ensureThumbnail', () => {
    const ORIGINAL =
      'https://project.supabase.co/storage/v1/object/public/hids-uploads/defects/a.webp';
    const originalFetch = global.fetch;
    let fetchMock: jest.Mock;

    beforeEach(() => {
      fetchMock = jest.fn().mockResolvedValue({ ok: false, status: 404 });
      global.fetch = fetchMock;
      (sharp as unknown as jest.Mock).mockReturnValue({
        rotate: jest.fn().mockReturnThis(),
        resize: jest.fn().mockReturnThis(),
        flatten: jest.fn().mockReturnThis(),
        webp: jest.fn().mockReturnThis(),
        jpeg: jest.fn().mockReturnThis(),
        toBuffer: jest.fn().mockResolvedValue(Buffer.from('thumb')),
      });
    });

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('resizes and uploads the thumbnail when HEAD returns 404', async () => {
      const url = await service.ensureThumbnail(ORIGINAL, 720);

      expect(fetchMock).toHaveBeenCalledWith(
        'https://example.com/mock.jpg',
        expect.objectContaining({ method: 'HEAD' }),
      );
      expect(mockBucket().list).not.toHaveBeenCalled();
      expect(mockBucket().download).toHaveBeenCalledWith('defects/a.webp');
      expect(mockBucket().upload).toHaveBeenCalledWith(
        expect.stringMatching(/^thumbs\/[0-9a-f]{40}\.webp$/),
        Buffer.from('thumb'),
        { contentType: 'image/webp', cacheControl: '31536000', upsert: true },
      );
      expect(url).toBe('https://example.com/mock.jpg');
    });

    // Chromium ฝัง WebP ลง PDF แบบคลายบีบ (~570KB/รูป) แต่ฝัง JPEG ทั้งไฟล์ตามเดิม
    it('stores report-width photos as JPEG so Chromium can embed them compressed', async () => {
      await service.ensureThumbnail(ORIGINAL, REPORT_THUMB_WIDTH);

      expect(mockBucket().upload).toHaveBeenCalledWith(
        expect.stringMatching(/^thumbs\/[0-9a-f]{40}\.jpg$/),
        Buffer.from('thumb'),
        { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true },
      );
    });

    it('pregenerates the on-screen and the report photo from the uploaded buffer', async () => {
      const spy = jest.spyOn(service, 'ensureThumbnail');
      const buffer = Buffer.from('in-memory-img');

      service.pregenerateThumbnails(ORIGINAL, buffer);
      await new Promise((resolve) => setImmediate(resolve));

      expect(spy.mock.calls).toEqual([
        [ORIGINAL, SCREEN_THUMB_WIDTH, buffer],
        [ORIGINAL, REPORT_THUMB_WIDTH, buffer],
      ]);
      expect(mockBucket().download).not.toHaveBeenCalled();
    });

    // เรียกซ้ำต้องไม่สร้างไฟล์ใหม่ ไม่งั้นทุกครั้งที่ render รายงานจะย่อรูปใหม่ทั้งเล่ม
    it('reuses the existing thumbnail via fast HEAD 200 without downloading or listing', async () => {
      fetchMock.mockResolvedValue({ ok: true, status: 200 });

      const url = await service.ensureThumbnail(ORIGINAL, 720);

      expect(mockBucket().list).not.toHaveBeenCalled();
      expect(mockBucket().download).not.toHaveBeenCalled();
      expect(mockBucket().upload).not.toHaveBeenCalled();
      expect(url).toBe('https://example.com/mock.jpg');
    });

    it('falls back to storage.list when HEAD throws a network error', async () => {
      fetchMock.mockRejectedValue(new Error('network error'));
      mockBucket().list.mockImplementation(
        (_folder: string, opts: { search: string }) =>
          Promise.resolve({ data: [{ name: opts.search }], error: null }),
      );

      const url = await service.ensureThumbnail(ORIGINAL, 600);

      expect(mockBucket().list).toHaveBeenCalledTimes(1);
      expect(mockBucket().download).not.toHaveBeenCalled();
      expect(url).toBe('https://example.com/mock.jpg');
    });

    // ครั้งแรกเช็กกับ Storage ครั้งเดียว หลังจากนั้นจำไว้ในหน่วยความจำ ไม่ต้องเช็กซ้ำทุก request
    it('remembers a confirmed thumbnail and skips the existence check next time', async () => {
      fetchMock.mockResolvedValue({ ok: true, status: 200 });

      await service.ensureThumbnail(ORIGINAL, 720);
      await service.ensureThumbnail(ORIGINAL, 720);

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('uses provided sourceBuffer directly without HEAD or download', async () => {
      const url = await service.ensureThumbnail(
        ORIGINAL,
        720,
        Buffer.from('in-memory-img'),
      );

      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockBucket().download).not.toHaveBeenCalled();
      expect(mockBucket().upload).toHaveBeenCalledTimes(1);
      expect(url).toBe('https://example.com/mock.jpg');
    });

    it('accepts 720px, 900px, and 1200px thumbnail widths', () => {
      expect(StorageService.isAllowedThumbWidth(720)).toBe(true);
      expect(StorageService.isAllowedThumbWidth(900)).toBe(true);
      expect(StorageService.isAllowedThumbWidth(1200)).toBe(true);
    });

    it('returns the url untouched when it is not a file in our bucket', async () => {
      const outside = 'https://images.unsplash.com/photo-123?w=600';

      await expect(service.ensureThumbnail(outside, 600)).resolves.toBe(
        outside,
      );

      expect(mockBucket().download).not.toHaveBeenCalled();
    });

    it('never makes a thumbnail of a thumbnail', async () => {
      const thumb =
        'https://project.supabase.co/storage/v1/object/public/hids-uploads/thumbs/abc.webp';

      await expect(service.ensureThumbnail(thumb, 600)).resolves.toBe(thumb);

      expect(mockBucket().download).not.toHaveBeenCalled();
    });
  });

  describe('deleteFile', () => {
    it('does nothing when given a null or undefined url', async () => {
      await service.deleteFile(null);
      await service.deleteFile(undefined);

      const client = (createClient as jest.Mock).mock.results[0].value;
      expect(client.storage.from().remove).not.toHaveBeenCalled();
    });

    it('does nothing when the url does not match the expected storage prefix', async () => {
      await service.deleteFile('https://example.com/unrelated/file.jpg');

      const client = (createClient as jest.Mock).mock.results[0].value;
      expect(client.storage.from().remove).not.toHaveBeenCalled();
    });

    it('extracts the storage-relative path from a public url and removes it', async () => {
      await service.deleteFile(
        'https://project.supabase.co/storage/v1/object/public/hids-uploads/reports/old.pdf',
      );

      const client = (createClient as jest.Mock).mock.results[0].value;
      // ลบรูปย่อที่ผูกกับไฟล์นั้นไปพร้อมกัน ไม่งั้นจะเหลือตกค้างกินพื้นที่โดยไม่มีใครอ้างถึง
      // (ดู ensureThumbnail) path ของรูปย่อคำนวณจาก path ต้นฉบับแบบตายตัวจึงรู้ล่วงหน้าได้
      const removed = client.storage.from().remove.mock.calls[0][0] as string[];
      expect(removed[0]).toBe('reports/old.pdf');
      const thumbs = removed.slice(1);
      expect(thumbs.length).toBeGreaterThan(0);
      expect(thumbs.every((p: string) => p.startsWith('thumbs/'))).toBe(true);
      // รูปรายงานเป็น .jpg แล้ว แต่ไฟล์ .webp ขนาดเดียวกันจากเวอร์ชันก่อนต้องถูกลบตามไปด้วย
      const jpg = thumbs.find((p) => p.endsWith('.jpg'));
      expect(jpg).toBeDefined();
      expect(thumbs).toContain(jpg?.replace('.jpg', '.webp'));
    });

    it('does not throw when the remove call itself returns an error', async () => {
      const client = (createClient as jest.Mock).mock.results[0].value;
      client.storage.from().remove.mockResolvedValueOnce({
        error: { message: 'not found' },
      });

      await expect(
        service.deleteFile(
          'https://project.supabase.co/storage/v1/object/public/hids-uploads/reports/missing.pdf',
        ),
      ).resolves.toBeUndefined();
    });
  });

  describe('local driver mode (STORAGE_DRIVER=local)', () => {
    const origDriver = process.env.STORAGE_DRIVER;
    const origLocalUrl = process.env.LOCAL_PUBLIC_URL;

    beforeEach(() => {
      process.env.STORAGE_DRIVER = 'local';
      process.env.LOCAL_PUBLIC_URL = 'http://localhost:3000';
    });

    afterEach(() => {
      if (origDriver === undefined) delete process.env.STORAGE_DRIVER;
      else process.env.STORAGE_DRIVER = origDriver;
      if (origLocalUrl === undefined) delete process.env.LOCAL_PUBLIC_URL;
      else process.env.LOCAL_PUBLIC_URL = origLocalUrl;
    });

    it('accepts local /uploads/ URLs in isOwnPublicUrl and rejects external hosts', () => {
      expect(
        StorageService.isOwnPublicUrl(
          'http://localhost:3000/uploads/defects/a.webp',
        ),
      ).toBe(true);
      expect(
        StorageService.isOwnPublicUrl(
          'https://evil.com/uploads/defects/a.webp',
        ),
      ).toBe(false);
    });

    it('writes, thumbnails, and deletes files on local disk without touching Supabase', async () => {
      (createClient as jest.Mock).mockClear();
      const localService = new StorageService();
      expect(createClient).not.toHaveBeenCalled();

      (sharp as unknown as jest.Mock).mockReturnValue({
        metadata: jest.fn().mockResolvedValue({
          width: 800,
          height: 600,
          format: 'webp',
        }),
        rotate: jest.fn().mockReturnThis(),
        resize: jest.fn().mockReturnThis(),
        webp: jest.fn().mockReturnThis(),
        toBuffer: jest.fn().mockResolvedValue(Buffer.from('local-thumb')),
      });

      const uploadedUrl = await localService.uploadImage(
        Buffer.from('local-img'),
        'test-local-spec',
      );
      expect(uploadedUrl).toMatch(
        /^http:\/\/localhost:3000\/uploads\/test-local-spec\/test-uuid\.webp$/,
      );

      const thumbUrl = await localService.ensureThumbnail(uploadedUrl, 400);
      expect(thumbUrl).toMatch(
        /^http:\/\/localhost:3000\/uploads\/thumbs\/[0-9a-f]{40}\.webp$/,
      );

      await localService.deleteFile(uploadedUrl);
    });
  });
});
