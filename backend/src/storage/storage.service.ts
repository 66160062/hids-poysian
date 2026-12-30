import { Injectable, Logger } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import { dirname, resolve } from 'path';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';

const BUCKET = 'hids-uploads';
const MAX_DIMENSION = 1920;
const MAX_PASSTHROUGH_BYTES = 1024 * 1024;
const WEBP_QUALITY = 80;
const PUBLIC_URL_PREFIX = `/storage/v1/object/public/${BUCKET}/`;
const LOCAL_URL_PREFIX = '/uploads/';
const DEFAULT_LOCAL_PUBLIC_URL = 'http://localhost:3000';

// รูปย่อสำหรับฝังในรายงาน PDF — ต้นฉบับเก็บที่ 1920px ซึ่งใหญ่กว่าที่เล่มใช้จริง (สูง 55mm ในกริด)
// หลายเท่า พอคูณรูปหลายร้อยใบ ไฟล์ PDF จะทะลุเพดานอัปโหลดของ Storage (ดู ReportsService)
const THUMB_FOLDER = 'thumbs';
const THUMB_QUALITY = 72;
// รูปในหน้าพรีวิวรายงานบนจอ
export const SCREEN_THUMB_WIDTH = 720;
const SCREEN_THUMB_QUALITY = 80;
// ทุกรูปในไฟล์ PDF — เป็น JPEG เพราะ Chromium ฝัง JPEG ลง PDF ทั้งไฟล์ แต่คลาย WebP ออกก่อนฝัง
// (วัดได้ WebP 720px = ~570KB/รูป, JPEG 1200px = ~260KB/รูป) จึงคมกว่าและไฟล์เล็กกว่า
export const REPORT_THUMB_WIDTH = 1200;
const REPORT_JPEG_QUALITY = 90;
// รูปย่อละเอียด 900px — คงไว้เพื่อรองรับลิงก์เก่า
const HIGH_RES_THUMB_WIDTH = 900;
const HIGH_RES_THUMB_QUALITY = 85;
// จำกัดความกว้างที่ยอมให้ขอ กันคนยิง endpoint สร้างไฟล์มั่วๆ เต็ม bucket
const ALLOWED_THUMB_WIDTHS = [
  400,
  600,
  SCREEN_THUMB_WIDTH,
  HIGH_RES_THUMB_WIDTH,
  REPORT_THUMB_WIDTH,
];
const EXISTS_HEAD_TIMEOUT_MS = 3_000;

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: 'local' | 'supabase' =
    process.env.STORAGE_DRIVER === 'local' ? 'local' : 'supabase';
  private readonly localRoot = resolve(process.cwd(), 'uploads');
  // path รูปย่อที่ยืนยันแล้วว่ามีอยู่ใน Storage — ข้ามการ list ซ้ำทุก request (แต่ละครั้งคือ round trip ไปโซล)
  // เป็นแค่ cache ในหน่วยความจำ: รีสตาร์ทแล้วหายก็แค่เช็กใหม่รอบเดียว
  private readonly knownThumbs = new Set<string>();
  private readonly client =
    this.driver === 'supabase'
      ? createClient(
          process.env.SUPABASE_URL ?? '',
          process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
        )
      : null;

  private get supabaseClient() {
    if (!this.client) {
      throw new Error('Supabase client is not initialized in local mode');
    }
    return this.client;
  }

  private localPublicBaseUrl(): string {
    return (process.env.LOCAL_PUBLIC_URL || DEFAULT_LOCAL_PUBLIC_URL).replace(
      /\/+$/,
      '',
    );
  }

  private localFilePath(storagePath: string): string {
    const normalized = storagePath.replace(/^\/+/, '');
    const full = resolve(this.localRoot, normalized);
    if (!full.startsWith(this.localRoot)) {
      throw new Error(`Invalid local storage path: ${storagePath}`);
    }
    return full;
  }

  async uploadImage(buffer: Buffer, folder: string): Promise<string> {
    const outputBuffer = await this.compress(buffer);
    return this.upload(outputBuffer, folder, 'webp', 'image/webp');
  }

  async uploadPdf(buffer: Buffer, folder: string): Promise<string> {
    return this.upload(buffer, folder, 'pdf', 'application/pdf');
  }

  static isAllowedThumbWidth(width: number): boolean {
    return ALLOWED_THUMB_WIDTHS.includes(width);
  }

  // ใช้กันทั้ง SSRF (ไป fetch URL มั่วๆ) และ open redirect ตรง endpoint รูปย่อ
  // ต้องเทียบ origin จริงของ URL — เดิมเช็คแค่ว่ามี path บัคเก็ตปนอยู่ในสตริง (includes) URL ของโดเมนอื่น
  // ที่ใส่ path นี้ไว้จึงผ่าน แล้วโดน redirect ออกไปเว็บภายนอกตอนย่อรูปไม่สำเร็จ (open redirect)
  static isOwnPublicUrl(url: string): boolean {
    if (process.env.STORAGE_DRIVER === 'local') {
      const localBase =
        process.env.LOCAL_PUBLIC_URL || DEFAULT_LOCAL_PUBLIC_URL;
      try {
        const target = new URL(url);
        const expected = new URL(localBase);
        return (
          (target.protocol === 'https:' || target.protocol === 'http:') &&
          target.origin === expected.origin &&
          target.pathname.startsWith(LOCAL_URL_PREFIX)
        );
      } catch {
        return false;
      }
    }

    const base = process.env.SUPABASE_URL;
    if (!base) return false;
    try {
      const target = new URL(url);
      const expected = new URL(base);
      return (
        (target.protocol === 'https:' || target.protocol === 'http:') &&
        target.origin === expected.origin &&
        target.pathname.startsWith(PUBLIC_URL_PREFIX)
      );
    } catch {
      return false;
    }
  }

  // คืน URL ของรูปย่อตามความกว้างที่ขอ สร้างให้ครั้งแรกครั้งเดียวแล้วใช้ซ้ำตลอด เพราะ path คำนวณ
  // จาก (path ต้นฉบับ + ความกว้าง) แบบตายตัว เรียกซ้ำจึงไม่สร้างไฟล์ซ้ำ
  // ถ้า URL ที่ส่งมาไม่ใช่ไฟล์ในบัคเก็ตเรา (เช่น placeholder ข้างนอก) จะคืนค่าเดิมกลับไปเฉยๆ
  // หากส่ง sourceBuffer มาด้วย (เช่นตอนเพิ่งอัปโหลดเสร็จ) จะย่อจาก buffer ในหน่วยความจำทันทีโดยไม่ต้องโหลดกลับจาก Storage
  async ensureThumbnail(
    publicUrl: string,
    width: number,
    sourceBuffer?: Buffer,
  ): Promise<string> {
    const originalPath = this.toStoragePath(publicUrl);
    if (!originalPath || originalPath.startsWith(`${THUMB_FOLDER}/`)) {
      return publicUrl;
    }

    const thumbPath = this.thumbPathFor(originalPath, width);
    if (
      !sourceBuffer &&
      (this.knownThumbs.has(thumbPath) || (await this.exists(thumbPath)))
    ) {
      this.knownThumbs.add(thumbPath);
      return this.publicUrlFor(thumbPath);
    }

    let inputBuffer = sourceBuffer;
    if (!inputBuffer) {
      if (this.driver === 'local') {
        inputBuffer = await fs.readFile(this.localFilePath(originalPath));
      } else {
        const { data, error } = await this.supabaseClient.storage
          .from(BUCKET)
          .download(originalPath);
        if (error || !data) {
          throw new Error(
            `โหลดรูปต้นฉบับจาก Supabase Storage ไม่สำเร็จ (${originalPath}): ${error?.message ?? 'ไม่มีข้อมูล'}`,
          );
        }
        inputBuffer = Buffer.from(await data.arrayBuffer());
      }
    }

    const isReportPhoto = width === REPORT_THUMB_WIDTH;
    const pipeline = sharp(inputBuffer)
      .rotate()
      .resize({ width, withoutEnlargement: true });
    const resized = await (
      isReportPhoto
        ? pipeline
            .flatten({ background: '#ffffff' }) // JPEG ไม่มีพื้นโปร่งใส แปลน PNG จะกลายเป็นพื้นดำ
            .jpeg({ quality: REPORT_JPEG_QUALITY, chromaSubsampling: '4:4:4' })
        : pipeline.webp({ quality: this.webpQualityFor(width) })
    ).toBuffer();

    if (this.driver === 'local') {
      const targetFile = this.localFilePath(thumbPath);
      await fs.mkdir(dirname(targetFile), { recursive: true });
      await fs.writeFile(targetFile, resized);
    } else {
      // upsert เพราะอาจมีอีก request สร้างไฟล์เดียวกันแซงไปก่อน ซึ่งไม่ใช่ปัญหา ผลลัพธ์เหมือนกัน
      const { error: uploadError } = await this.supabaseClient.storage
        .from(BUCKET)
        .upload(thumbPath, resized, {
          contentType: isReportPhoto ? 'image/jpeg' : 'image/webp',
          cacheControl: '31536000',
          upsert: true,
        });
      if (uploadError) {
        throw new Error(
          `อัปโหลดรูปย่อไป Supabase Storage ไม่สำเร็จ: ${uploadError.message}`,
        );
      }
    }

    this.knownThumbs.add(thumbPath);
    return this.publicUrlFor(thumbPath);
  }

  // สร้างรูปย่อล่วงหน้าแบบ fire-and-forget หลังอัปโหลดรูปเสร็จ เพื่อไม่ให้ตอน render PDF ต้องมาย่อทีละร้อยใบ
  // ไม่ throw เด็ดขาด — ถ้าพลาดก็ปล่อยให้ warmThumbnails/ImagesController สร้างตามหลังได้เอง
  // ย่อจาก buffer ที่เพิ่งอัปโหลด จึงไม่ต้องดึงต้นฉบับกลับจาก Storage (egress) ตอนมีคนเปิดรายงาน
  pregenerateThumbnails(
    publicUrl: string | null | undefined,
    sourceBuffer: Buffer,
  ): void {
    if (!publicUrl) return;
    void (async () => {
      // ทีละขนาด ไม่ขนานกัน — ช่างอัปโหลดรูปติดๆ กัน เครื่องเล็กแรมไม่พอ
      for (const width of [SCREEN_THUMB_WIDTH, REPORT_THUMB_WIDTH]) {
        try {
          await this.ensureThumbnail(publicUrl, width, sourceBuffer);
        } catch (error) {
          this.logger.warn(
            `สร้างรูปย่อล่วงหน้าไม่สำเร็จ (${publicUrl}, w=${width}): ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    })();
  }

  // ลบเฉพาะรูปย่อที่ผูกกับไฟล์ต้นฉบับ (best-effort)
  async deleteThumbnails(
    publicUrl: string | null | undefined,
    widths: readonly number[] = ALLOWED_THUMB_WIDTHS,
  ): Promise<void> {
    if (!publicUrl) return;
    const path = this.toStoragePath(publicUrl);
    if (!path) return;

    const thumbPaths = this.thumbPathsToDelete(path, widths);
    thumbPaths.forEach((p) => this.knownThumbs.delete(p));
    if (this.driver === 'local') {
      await Promise.all(
        thumbPaths.map((p) =>
          fs.rm(this.localFilePath(p), { force: true }).catch(() => undefined),
        ),
      );
      return;
    }
    const { error } = await this.supabaseClient.storage
      .from(BUCKET)
      .remove(thumbPaths);
    if (error) {
      this.logger.warn(
        `ลบรูปย่อออกจาก Supabase Storage ไม่สำเร็จ (${path}): ${error.message}`,
      );
    }
  }

  // ลบไฟล์เก่าออกจาก Storage ตอนมีไฟล์ใหม่มาแทนที่ (เช่น PDF cache ที่ regenerate ทับ) —
  // best-effort เท่านั้น ไม่ throw ถ้าลบไม่สำเร็จ เพราะไฟล์ใหม่ใช้งานได้อยู่แล้ว แค่ลบของเก่าไม่ทันไม่ใช่ปัญหาคอขาดบาดตาย
  // ลบรูปย่อที่ผูกกับไฟล์นั้นตามไปด้วย ไม่งั้นจะเหลือตกค้างกินพื้นที่โดยไม่มีใครอ้างถึง
  async deleteFile(publicUrl: string | null | undefined): Promise<void> {
    if (!publicUrl) return;

    const path = this.toStoragePath(publicUrl);
    if (!path) return;

    const paths = [
      path,
      ...this.thumbPathsToDelete(path, ALLOWED_THUMB_WIDTHS),
    ];

    paths.forEach((p) => this.knownThumbs.delete(p));
    if (this.driver === 'local') {
      await Promise.all(
        paths.map((p) =>
          fs.rm(this.localFilePath(p), { force: true }).catch(() => undefined),
        ),
      );
      return;
    }
    const { error } = await this.supabaseClient.storage
      .from(BUCKET)
      .remove(paths);
    if (error) {
      this.logger.warn(
        `ลบไฟล์เก่าออกจาก Supabase Storage ไม่สำเร็จ (${path}): ${error.message}`,
      );
    }
  }

  private toStoragePath(publicUrl: string): string | null {
    const prefix =
      this.driver === 'local' ? LOCAL_URL_PREFIX : PUBLIC_URL_PREFIX;
    const idx = publicUrl.indexOf(prefix);
    if (idx === -1) return null;
    const relative = publicUrl.slice(idx + prefix.length);
    if (relative.includes('..')) return null;
    return relative;
  }

  private publicUrlFor(path: string): string {
    if (this.driver === 'local') {
      return `${this.localPublicBaseUrl()}${LOCAL_URL_PREFIX}${path}`;
    }
    return this.supabaseClient.storage.from(BUCKET).getPublicUrl(path).data
      .publicUrl;
  }

  // hash จาก path ต้นฉบับ ไม่ใช่ชื่อไฟล์ดิบ เพื่อให้ได้ path สั้นและไม่ชนกันข้ามโฟลเดอร์
  private thumbPathFor(originalPath: string, width: number): string {
    const key = createHash('sha1')
      .update(`${originalPath}|${width}`)
      .digest('hex');
    const extension = width === REPORT_THUMB_WIDTH ? 'jpg' : 'webp';
    return `${THUMB_FOLDER}/${key}.${extension}`;
  }

  // รวมไฟล์ .webp ของรูปรายงานจากเวอร์ชันก่อนเปลี่ยนเป็น JPEG ไม่งั้นจะค้างกินพื้นที่ตลอดไป
  private thumbPathsToDelete(
    originalPath: string,
    widths: readonly number[],
  ): string[] {
    return widths.flatMap((width) => {
      const path = this.thumbPathFor(originalPath, width);
      return width === REPORT_THUMB_WIDTH
        ? [path, path.replace(/\.jpg$/, '.webp')]
        : [path];
    });
  }

  private webpQualityFor(width: number): number {
    if (width >= HIGH_RES_THUMB_WIDTH) return HIGH_RES_THUMB_QUALITY;
    if (width >= SCREEN_THUMB_WIDTH) return SCREEN_THUMB_QUALITY;
    return THUMB_QUALITY;
  }

  // เช็กผ่าน HEAD ไปที่ public URL ก่อน (วิ่งชน CDN โดยตรง เร็วกว่า storage.list ที่ต้อง query DB ของ Supabase)
  // ถ้า HEAD error/timeout หรือได้สถานะที่ไม่ใช่ 2xx/404 ค่อย fallback ไปใช้ storage.list
  private async exists(path: string): Promise<boolean> {
    if (this.driver === 'local') {
      try {
        await fs.access(this.localFilePath(path));
        return true;
      } catch {
        return false;
      }
    }

    const publicUrl = this.publicUrlFor(path);
    if (typeof fetch === 'function' && /^https?:\/\//.test(publicUrl)) {
      try {
        const res = await fetch(publicUrl, {
          method: 'HEAD',
          signal: AbortSignal.timeout(EXISTS_HEAD_TIMEOUT_MS),
        });
        if (res.ok) return true;
        if (res.status === 404 || res.status === 400) return false;
      } catch {
        // fallback ไปใช้ storage.list ด้านล่าง
      }
    }

    const slash = path.lastIndexOf('/');
    const folder = slash === -1 ? '' : path.slice(0, slash);
    const name = slash === -1 ? path : path.slice(slash + 1);

    const { data } = await this.supabaseClient.storage
      .from(BUCKET)
      .list(folder, { search: name, limit: 1 });

    return (data ?? []).some((item) => item.name === name);
  }

  private async upload(
    buffer: Buffer,
    folder: string,
    extension: string,
    contentType: string,
  ): Promise<string> {
    const path = `${folder}/${uuidv4()}.${extension}`;

    if (this.driver === 'local') {
      const targetFile = this.localFilePath(path);
      await fs.mkdir(dirname(targetFile), { recursive: true });
      await fs.writeFile(targetFile, buffer);
      return this.publicUrlFor(path);
    }

    const { error } = await this.supabaseClient.storage
      .from(BUCKET)
      .upload(path, buffer, {
        contentType,
        // ชื่อไฟล์เป็น uuid ใหม่ทุกครั้ง เนื้อหาไม่เปลี่ยนแน่นอน — ให้เบราว์เซอร์/CDN จำไว้ 1 ปี
        // (ค่าเริ่มต้นแค่ 1 ชั่วโมง ทำให้กลับมาดูรูปเดิมวันถัดไปต้องโหลดใหม่หมด)
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      throw new Error(
        `อัปโหลดไฟล์ไป Supabase Storage ไม่สำเร็จ: ${error.message}`,
      );
    }

    return this.supabaseClient.storage.from(BUCKET).getPublicUrl(path).data
      .publicUrl;
  }

  // ข้ามการ re-encode ถ้าไฟล์ที่ส่งมาเล็ก/เป็น webp อยู่แล้ว กันไม่ให้เสียคุณภาพซ้ำโดยไม่จำเป็น
  private async compress(buffer: Buffer): Promise<Buffer> {
    const metadata = await sharp(buffer).metadata();
    const withinSize = buffer.byteLength <= MAX_PASSTHROUGH_BYTES;
    const withinDimensions =
      (metadata.width ?? Infinity) <= MAX_DIMENSION &&
      (metadata.height ?? Infinity) <= MAX_DIMENSION;

    if (withinSize && withinDimensions && metadata.format === 'webp') {
      return buffer;
    }

    return sharp(buffer)
      .rotate()
      .resize({
        width: MAX_DIMENSION,
        height: MAX_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
  }
}
