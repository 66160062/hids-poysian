import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';

// ไม่มีตัวกลางแปล error จากฐานข้อมูล เดิมทุกอย่างจึงกลายเป็น 500 "Internal server error" — ทั้งที่ส่วนใหญ่
// เป็นความผิดของ input (id ไม่ใช่ตัวเลข, ข้อมูลยาวเกิน, อ้างอิงของที่ไม่มี) หรือหาไม่เจอ ทำให้หน้าเว็บแยกไม่ออกว่า
// ควรบอกผู้ใช้ว่าอะไร และ log ของจริงจมอยู่ในกองนี้ ตัวนี้แปลเป็นสถานะที่ถูก (4xx) และไม่ส่ง SQL ออกไปให้ client
type PgDriverError = { code?: string; detail?: string };

interface Mapped {
  status: number;
  message: string;
  error: string;
}

const BAD_INPUT_CODES = new Set([
  '22P02', // invalid_text_representation — เช่น id = NaN / 'abc'
  '22003', // numeric_value_out_of_range
  '22007', // invalid_datetime_format
  '22008', // datetime_field_overflow
  '23502', // not_null_violation
]);

function mapQueryFailed(err: QueryFailedError): Mapped | null {
  const driver = (err as unknown as { driverError?: PgDriverError })
    .driverError;
  const code = driver?.code;
  if (!code) return null;

  if (code === '22001') {
    return {
      status: HttpStatus.BAD_REQUEST,
      message: 'ข้อมูลบางช่องยาวเกินกำหนด',
      error: 'Bad Request',
    };
  }
  if (BAD_INPUT_CODES.has(code)) {
    return {
      status: HttpStatus.BAD_REQUEST,
      message: 'ข้อมูลไม่ถูกต้อง',
      error: 'Bad Request',
    };
  }
  if (code === '23505') {
    return {
      status: HttpStatus.CONFLICT,
      message: 'ข้อมูลนี้มีอยู่ในระบบแล้ว',
      error: 'Conflict',
    };
  }
  if (code === '23503') {
    // ลบของที่ยังถูกอ้างถึง = ขัดกับสถานะปัจจุบัน (409); บันทึกโดยอ้างถึงของที่ไม่มี = input ผิด (400)
    const stillReferenced = (driver?.detail ?? '').includes('still referenced');
    return stillReferenced
      ? {
          status: HttpStatus.CONFLICT,
          message: 'ลบไม่ได้ เพราะข้อมูลนี้ถูกใช้งานอยู่',
          error: 'Conflict',
        }
      : {
          status: HttpStatus.BAD_REQUEST,
          message: 'อ้างอิงข้อมูลที่ไม่มีอยู่ในระบบ',
          error: 'Bad Request',
        };
  }
  return null;
}

@Catch(EntityNotFoundError, QueryFailedError)
export class TypeOrmExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(TypeOrmExceptionFilter.name);

  catch(
    exception: EntityNotFoundError | QueryFailedError,
    host: ArgumentsHost,
  ): void {
    const http = host.switchToHttp();
    const res = http.getResponse<{
      status: (code: number) => { json: (body: unknown) => void };
    }>();
    const req = http.getRequest<{ method?: string; url?: string }>();

    let mapped: Mapped | null =
      exception instanceof EntityNotFoundError
        ? {
            status: HttpStatus.NOT_FOUND,
            message: 'ไม่พบข้อมูลที่ต้องการ',
            error: 'Not Found',
          }
        : mapQueryFailed(exception);

    if (!mapped) {
      // error ฐานข้อมูลที่ไม่รู้จัก — log เต็มไว้ฝั่ง server แต่ตอบ client แบบไม่เผย SQL
      this.logger.error(
        `${req.method ?? ''} ${req.url ?? ''} — ${exception.message}`,
        exception.stack,
      );
      mapped = {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง',
        error: 'Internal Server Error',
      };
    }

    res.status(mapped.status).json({
      statusCode: mapped.status,
      message: mapped.message,
      error: mapped.error,
    });
  }
}
