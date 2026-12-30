import {
  Account,
  assignInspector,
  call,
  createAccount,
  createJob,
  createRound,
  loginAsSuperAdmin,
  must,
  PASSWORD,
  unique,
} from './support/api';

describe('login and roles', () => {
  let superAdmin: string;
  let admin: Account;
  let inspector: Account;

  beforeAll(async () => {
    superAdmin = await loginAsSuperAdmin();
    [admin, inspector] = await Promise.all([
      createAccount(superAdmin, 'admin'),
      createAccount(superAdmin, 'inspector'),
    ]);
  });

  it('logs in regardless of email case and never returns the password hash', async () => {
    const response = await call('post', '/auth/login')
      .send({ email: ` ${admin.email.toUpperCase()} `, password: PASSWORD })
      .expect(201);

    expect(response.body).toMatchObject({
      access_token: expect.any(String) as string,
      user: { id: admin.id, role: 'admin' },
    });
    expect(response.text).not.toContain('$2');
  });

  it('answers a wrong password and an unknown email with the same 401', async () => {
    const wrongPassword = await call('post', '/auth/login')
      .send({ email: admin.email, password: 'wrong' })
      .expect(401);
    const unknownEmail = await call('post', '/auth/login')
      .send({ email: 'nobody@hids.test', password: 'wrong' })
      .expect(401);

    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('refuses requests without a token or with a forged one', async () => {
    await call('get', '/inspection-jobs').expect(401);
    await call('get', '/inspection-jobs', 'not.a.token').expect(401);
  });

  it('renews a staff session with a token that works', async () => {
    const renewed = await must<{ access_token: string; user: { id: number } }>(
      call('post', '/auth/renew', admin.token),
    );

    expect(renewed.user.id).toBe(admin.id);
    await call('get', '/customers', renewed.access_token).expect(200);
  });

  it('refuses to renew a deleted account, a customer link, or no session', async () => {
    const leaver = await createAccount(superAdmin, 'inspector');
    await call('delete', `/users/${leaver.id}`, superAdmin).expect(200);
    const job = await createJob(admin.token);
    const { code } = await must<{ code: string }>(
      call('post', `/auth/share-code/${job.jobId}`, admin.token).send({}),
    );
    const { token: link } = await must<{ token: string }>(
      call('get', `/auth/share/${code}`),
    );

    await call('post', '/auth/renew', leaver.token).expect(401);
    await call('post', '/auth/renew', link).expect(403);
    await call('post', '/auth/renew').expect(401);
  });

  it('keeps admin work away from inspectors', async () => {
    await call('get', '/customers', inspector.token).expect(403);
    await call('post', '/users', inspector.token)
      .send({ email: 'new@hids.test', role: 'super_admin' })
      .expect(403);
    await call('get', '/customers', admin.token).expect(200);
  });

  it('opens a round to an inspector only once they are assigned to its job', async () => {
    const job = await createJob(admin.token);
    const round = await createRound(admin.token, job.jobId);
    const path = `/inspection-rounds/${round.roundId}`;

    await call('get', path, inspector.token).expect(403);
    await assignInspector(admin.token, job.jobId, inspector.id);
    await call('get', path, inspector.token).expect(200);
  });

  it('opens only the assigned round to an inspector who was assigned to that round', async () => {
    const job = await createJob(admin.token);
    const [assigned, other] = await Promise.all([
      createRound(admin.token, job.jobId, 1),
      createRound(admin.token, job.jobId, 2),
    ]);
    await must(
      call('post', '/job-assignments', admin.token).send({
        jobId: job.jobId,
        inspectorId: inspector.id,
        roundId: assigned.roundId,
      }),
    );

    const open = (roundId: number) =>
      call('get', `/inspection-rounds/${roundId}`, inspector.token);
    await open(assigned.roundId).expect(200);
    await open(other.roundId).expect(403);
  });

  it('opens a job to the members of its team, and to no other team', async () => {
    const createTeam = () =>
      must<{ team_Id: number }>(
        call('post', '/teams', admin.token).field('team_name', unique('ทีม')),
      );
    const [team, otherTeam] = await Promise.all([createTeam(), createTeam()]);
    const [member, outsider] = await Promise.all([
      createAccount(await loginAsSuperAdmin(), 'inspector'),
      createAccount(await loginAsSuperAdmin(), 'inspector'),
    ]);
    const joinTeam = (userId: number, teamId: number) =>
      must(
        call('patch', `/users/${userId}`, admin.token).field('teamId', teamId),
      );
    await joinTeam(member.id, team.team_Id);
    await joinTeam(outsider.id, otherTeam.team_Id);
    const job = await createJob(admin.token);
    const round = await createRound(admin.token, job.jobId);
    await must(
      call('post', '/assignments', admin.token).send({
        jobId: job.jobId,
        teamId: team.team_Id,
      }),
    );

    const path = `/inspection-rounds/${round.roundId}`;
    await call('get', path, member.token).expect(200);
    await call('get', path, outsider.token).expect(403);
  });

  it('limits a customer link to its own job', async () => {
    const [own, other] = await Promise.all([
      createJob(admin.token),
      createJob(admin.token),
    ]);
    const [ownRound, otherRound] = await Promise.all([
      createRound(admin.token, own.jobId),
      createRound(admin.token, other.jobId),
    ]);
    const { code } = await must<{ code: string }>(
      call('post', `/auth/share-code/${own.jobId}`, admin.token).send({}),
    );
    const { token } = await must<{ token: string }>(
      call('get', `/auth/share/${code}`),
    );
    const roundWithLink = (roundId: number) =>
      call('get', `/inspection-rounds/${roundId}`).query({ token });

    await roundWithLink(ownRound.roundId).expect(200);
    await roundWithLink(otherRound.roundId).expect(403);
  });
});
