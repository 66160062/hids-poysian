import {
  Account,
  assignInspector,
  call,
  createAccount,
  createDefectPlace,
  createJob,
  createRound,
  eventually,
  Job,
  loginAsSuperAdmin,
  must,
  postDefect,
  Round,
  sentEmails,
  submitRound,
} from './support/api';
import { Stack, startStack } from './support/stack';
import { withConnection } from './support/test-database';

// These tests stop the server or run a second process, so they cannot share the one from the global setup.
describe('restarts and parallel processes', () => {
  let stack: Stack;
  let admin: Account;
  let job: Job;
  let round: Round;
  let inspector: Account;

  // Reading the report over the API starts a render, which would hide a lost one.
  const storedReportUrl = () =>
    withConnection(stack.database, async (db) => {
      const [row] = await db.query<{ last_pdf_url: string | null }[]>(
        'SELECT last_pdf_url FROM inspection_round WHERE round_id = $1',
        [round.roundId],
      );
      return row.last_pdf_url;
    });

  const storedReportFiles = async (): Promise<unknown[]> => {
    const response = await fetch(
      `${stack.fakesUrl}/storage/v1/object/list/hids-uploads`,
      { method: 'POST', body: JSON.stringify({ prefix: 'reports' }) },
    );
    return (await response.json()) as unknown[];
  };

  beforeAll(async () => {
    stack = await startStack({ database: 'hids_e2e_restart', port: 3100 });
    process.env.E2E_API_URL = stack.apiUrl;
    process.env.E2E_FAKES_URL = stack.fakesUrl;
    const superAdmin = await loginAsSuperAdmin();
    admin = await createAccount(superAdmin, 'admin');
    inspector = await createAccount(superAdmin, 'inspector');
  });

  beforeEach(async () => {
    job = await createJob(admin.token);
    await assignInspector(admin.token, job.jobId, inspector.id);
    round = await createRound(admin.token, job.jobId);
  });

  afterAll(() => stack?.stop());

  it('still sends the email of a round that was approved just before', async () => {
    await submitRound(inspector.token, round.roundId);
    await must(
      call('patch', `/inspection-rounds/${round.roundId}/approve`, admin.token),
    );

    await stack.stopServer();

    expect(await sentEmails(job.customerEmail)).toHaveLength(1);
    await stack.startServer();
  });

  // Renders the first report, then changes its data. The next render waits 30 s for more changes.
  const queueReport = async (): Promise<string> => {
    const place = await createDefectPlace(admin.token);
    await must(
      call(
        'patch',
        `/inspection-rounds/${round.roundId}/confirm-inspection`,
        inspector.token,
      ),
    );
    const url = await eventually(storedReportUrl, 'the first report');
    await must(postDefect(inspector.token, round.roundId, place, 'ฝ้ารั่ว'));
    return url;
  };

  it('renders the report of a defect that was added just before', async () => {
    const recovering = { DISABLE_REPORT_SWEEP: 'false' };
    await stack.stopServer();
    await stack.startServer(recovering);
    const before = await queueReport();

    await stack.stopServer();
    await stack.startServer(recovering);

    await eventually(
      async () => (await storedReportUrl()) !== before,
      'the report that the restart interrupted',
    );
  });

  it('leaves an interrupted report to the sweep command when DISABLE_REPORT_SWEEP is true', async () => {
    const disabled = { DISABLE_REPORT_SWEEP: 'true' };
    await stack.stopServer();
    await stack.startServer(disabled);
    const before = await queueReport();

    await stack.stopServer();
    await stack.startServer(disabled);
    // Recovery starts 5 s after boot, and a render takes about 2 s here.
    await new Promise((done) => setTimeout(done, 12_000));
    expect(await storedReportUrl()).toBe(before);

    await stack.run('dist/cli/sweep-reports.js', [], disabled);
    expect(await storedReportUrl()).not.toBe(before);
  });

  it('keeps one report when two sweep commands render the same round', async () => {
    await must(
      call(
        'patch',
        `/inspection-rounds/${round.roundId}/confirm-inspection`,
        inspector.token,
      ),
    );
    const before = await eventually(storedReportUrl, 'the first report');
    await withConnection(stack.database, (db) =>
      db.query(
        `UPDATE inspection_round SET last_pdf_hash = 'old' WHERE round_id = $1`,
        [round.roundId],
      ),
    );

    const filesBefore = await storedReportFiles();

    await Promise.all([
      stack.run('dist/cli/sweep-reports.js'),
      stack.run('dist/cli/sweep-reports.js'),
    ]);

    const after = await storedReportUrl();
    expect(after).not.toBe(before);
    expect((await fetch(after as string)).status).toBe(200);
    expect(await storedReportFiles()).toHaveLength(filesBefore.length);
  });
});
