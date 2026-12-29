import sharp from 'sharp';
import {
  Account,
  assignInspector,
  call,
  createAccount,
  createDefectPlace,
  createJob,
  createRound,
  DefectItem,
  DefectPlace,
  Job,
  listDefects,
  loginAsSuperAdmin,
  must,
  postDefect,
  Round,
  submitRound,
} from './support/api';

const photo = () =>
  sharp({
    create: { width: 60, height: 40, channels: 3, background: '#c33' },
  })
    .jpeg()
    .toBuffer();

describe('defects', () => {
  let admin: Account;
  let inspector: Account;
  let place: DefectPlace;
  let job: Job;
  let round: Round;

  beforeAll(async () => {
    const superAdmin = await loginAsSuperAdmin();
    [admin, inspector] = await Promise.all([
      createAccount(superAdmin, 'admin'),
      createAccount(superAdmin, 'inspector'),
    ]);
    place = await createDefectPlace(admin.token);
  });

  beforeEach(async () => {
    job = await createJob(admin.token);
    await assignInspector(admin.token, job.jobId, inspector.id);
    round = await createRound(admin.token, job.jobId);
  });

  it('stores the photo as WebP and lists the defect on its round', async () => {
    const created = await must<DefectItem>(
      postDefect(inspector.token, round.roundId, place, 'กระเบื้องร่อน').attach(
        'file',
        await photo(),
        'photo.jpg',
      ),
    );

    expect(created).toMatchObject({
      description: 'กระเบื้องร่อน',
      status: 'pending_repair',
    });
    const image = await fetch(created.imageUrl);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe('image/webp');
    expect(await listDefects(inspector.token, round.roundId)).toEqual([
      expect.objectContaining({ defectId: created.defectId }),
    ]);
  });

  it('answers 413 to a photo over 15 MB instead of holding it in memory', async () => {
    await call('post', '/teams', admin.token)
      .field('team_name', 'ทีมไฟล์ใหญ่')
      .attach('logo_url', Buffer.alloc(16 * 1024 * 1024), 'big.png')
      .expect(413);
  });

  it('rejects a defect without a room, and a second one at the same spot', async () => {
    await call('post', '/defects', inspector.token)
      .field('roundId', round.roundId)
      .field('severity', 'Major')
      .expect(400);
    await postDefect(inspector.token, round.roundId, place, 'รอยร้าว').expect(
      201,
    );
    await postDefect(inspector.token, round.roundId, place, 'รอยร้าว').expect(
      409,
    );
  });

  it('goes from repair by the contractor link to verified by the inspector', async () => {
    const defect = await must<DefectItem>(
      postDefect(inspector.token, round.roundId, place, 'สีลอก'),
    );
    const { token } = await must<{ token: string }>(
      call('get', '/auth/generate-link', admin.token).query({
        project_id: job.jobId,
        role: 'contractor',
      }),
    );

    await call('put', '/defects/contractor-update')
      .query({ token })
      .field('defectId', defect.defectId)
      .field('contractorId', job.contractorId)
      .field('note', 'ทาสีใหม่แล้ว')
      .expect(200);
    const [repaired] = await listDefects(inspector.token, round.roundId);
    expect(repaired).toMatchObject({
      status: 'repaired',
      contractorNote: 'ทาสีใหม่แล้ว',
    });

    await call('patch', `/defects/${defect.defectId}`, inspector.token)
      .field('status', 'verified')
      .expect(200);
    const [verified] = await listDefects(inspector.token, round.roundId);
    expect(verified.status).toBe('verified');
  });

  it('locks defects for the inspector after submission, but not for the admin', async () => {
    const defect = await must<DefectItem>(
      postDefect(inspector.token, round.roundId, place, 'ประตูฝืด'),
    );
    await submitRound(inspector.token, round.roundId);
    const path = `/defects/${defect.defectId}`;

    await call('delete', path, inspector.token).expect(403);
    await call('delete', path, admin.token).expect(200);
    expect(await listDefects(admin.token, round.roundId)).toEqual([]);
  });
});
