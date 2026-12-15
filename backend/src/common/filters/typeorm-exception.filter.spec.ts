import { ArgumentsHost } from '@nestjs/common';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';
import { TypeOrmExceptionFilter } from './typeorm-exception.filter';

function makeHost() {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: 'GET', url: '/x' }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

function pgError(code: string, detail = ''): QueryFailedError {
  const driverError = Object.assign(new Error('pg'), { code, detail });
  return new QueryFailedError('SELECT 1', [], driverError);
}

describe('TypeOrmExceptionFilter', () => {
  const filter = new TypeOrmExceptionFilter();

  it('maps EntityNotFoundError (findOneOrFail) to 404', () => {
    const { host, status, json } = makeHost();
    filter.catch(new EntityNotFoundError('Customer', { customerId: 9 }), host);
    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        message: 'ไม่พบข้อมูลที่ต้องการ',
      }),
    );
  });

  it.each([
    ['22P02', 'invalid id such as NaN'],
    ['22003', 'number out of range'],
    ['22007', 'invalid date'],
    ['22008', 'date out of range'],
    ['23502', 'missing required value'],
  ])('maps %s (%s) to 400', (code) => {
    const { host, status } = makeHost();
    filter.catch(pgError(code), host);
    expect(status).toHaveBeenCalledWith(400);
  });

  it('maps value-too-long (22001) to 400 with a specific message', () => {
    const { host, status, json } = makeHost();
    filter.catch(pgError('22001'), host);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'ข้อมูลบางช่องยาวเกินกำหนด' }),
    );
  });

  it('maps unique violation (23505) to 409', () => {
    const { host, status } = makeHost();
    filter.catch(pgError('23505'), host);
    expect(status).toHaveBeenCalledWith(409);
  });

  it('maps FK violation on delete ("still referenced") to 409', () => {
    const { host, status, json } = makeHost();
    filter.catch(
      pgError(
        '23503',
        'Key (room_id)=(3) is still referenced from table "defect".',
      ),
      host,
    );
    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'ลบไม่ได้ เพราะข้อมูลนี้ถูกใช้งานอยู่',
      }),
    );
  });

  it('maps FK violation on insert ("not present") to 400', () => {
    const { host, status, json } = makeHost();
    filter.catch(
      pgError('23503', 'Key (floor_id)=(999) is not present in table "floor".'),
      host,
    );
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'อ้างอิงข้อมูลที่ไม่มีอยู่ในระบบ' }),
    );
  });

  it('keeps unknown database errors as 500 without leaking SQL', () => {
    const { host, status, json } = makeHost();
    filter.catch(pgError('XX000'), host);
    expect(status).toHaveBeenCalledWith(500);
    const body = json.mock.calls[0][0] as Record<string, unknown>;
    expect(JSON.stringify(body)).not.toContain('SELECT');
  });
});
