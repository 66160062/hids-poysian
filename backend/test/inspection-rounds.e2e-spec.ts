import {
  Account,
  assignInspector,
  call,
  createAccount,
  createDefectPlace,
  createJob,
  createRound,
  DefectPlace,
  Job,
  listDefects,
  loginAsSuperAdmin,
  must,
  postDefect,
  Round,
  submitRound,
} from './support/api';

const REASON = 'ลูกค้าขอให้แก้ไขรายงานก่อน';

describe('inspection round lifecycle', () => {
  let admin: Account;
  let inspector: Account;
  let place: DefectPlace;
  let job: Job;
  let round: Round;

  const patchRound = (action: string, token = admin.token, body?: object) =>
    call('patch', `/inspection-rounds/${round.roundId}/${action}`, token).send(
      body,
    );
  const jobStatus = async () =>
    (
      await must<{ status: string }>(
        call('get', `/inspection-jobs/${job.jobId}`, admin.token),
      )
    ).status;
  const addDefect = () =>
    must(postDefect(inspector.token, round.roundId, place, 'ผนังแตกร้าว'));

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

  it('will not submit before the inspection and the summary are confirmed', async () => {
    await patchRound('submit', inspector.token).expect(400);
    await patchRound('confirm-inspection', inspector.token).expect(200);
    await patchRound('submit', inspector.token).expect(400);
    await patchRound('confirm-summary', inspector.token).expect(200);

    const submitted = await patchRound('submit', inspector.token).expect(200);

    expect(submitted.body).toMatchObject({ status: 'SUBMITTED' });
    expect(await jobStatus()).toBe('Pending');
  });

  it('closes the job when a round without open defects is approved', async () => {
    await patchRound('approve').expect(400);
    await submitRound(inspector.token, round.roundId);

    await patchRound('approve').expect(200);

    expect(await jobStatus()).toBe('Completed');
  });

  it('keeps the job open while defects remain, and carries them to the next round', async () => {
    await addDefect();
    const nextRound = { jobId: job.jobId, roundNumber: 2 };
    await call('post', '/inspection-rounds', admin.token)
      .send({ ...nextRound, scheduledDate: new Date().toISOString() })
      .expect(400);
    await submitRound(inspector.token, round.roundId);
    await patchRound('approve').expect(200);
    expect(await jobStatus()).toBe('Active');

    const second = await createRound(admin.token, job.jobId, 2);

    expect(await listDefects(admin.token, second.roundId)).toEqual([
      expect.objectContaining({ description: 'ผนังแตกร้าว' }),
    ]);
  });

  it('unapproves with a reason, reopens the job and records who did it', async () => {
    await submitRound(inspector.token, round.roundId);
    await patchRound('approve').expect(200);

    await patchRound('unapprove', inspector.token, { reason: REASON }).expect(
      403,
    );
    await patchRound('unapprove', admin.token, { reason: 'สั้น' }).expect(400);
    const reopened = await patchRound('unapprove', admin.token, {
      reason: REASON,
    }).expect(200);

    expect(reopened.body).toMatchObject({
      status: 'SUBMITTED',
      approvedAt: null,
    });
    expect(await jobStatus()).toBe('Pending');
    const logs = await must<object[]>(
      call(
        'get',
        `/inspection-rounds/${round.roundId}/approval-logs`,
        admin.token,
      ),
    );
    expect(logs).toEqual([
      expect.objectContaining({
        action: 'UNAPPROVED',
        reason: REASON,
        actorUserId: admin.id,
      }),
      expect.objectContaining({ action: 'APPROVED' }),
    ]);
    await patchRound('unapprove', admin.token, { reason: REASON }).expect(409);
  });

  it('can send an unapproved round back to the inspector', async () => {
    await submitRound(inspector.token, round.roundId);
    await patchRound('approve').expect(200);

    const response = await patchRound('unapprove', admin.token, {
      reason: REASON,
      sendBackToInspector: true,
    }).expect(200);

    expect(response.body).toMatchObject({ status: 'SCHEDULED' });
  });

  it('cancels an open round once, and lets a new one be scheduled', async () => {
    await patchRound('cancel', inspector.token, { reason: REASON }).expect(403);
    const [first, second] = await Promise.all([
      patchRound('cancel', admin.token, { reason: REASON }),
      patchRound('cancel', admin.token, { reason: REASON }),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect(await jobStatus()).toBe('Draft');
    await patchRound('confirm-inspection', inspector.token).expect(400);
    await createRound(admin.token, job.jobId, 2);
    expect(await jobStatus()).toBe('Active');
  });

  it('refuses to cancel an approved round', async () => {
    await submitRound(inspector.token, round.roundId);
    await patchRound('approve').expect(200);

    await patchRound('cancel', admin.token, { reason: REASON }).expect(400);
  });
});
