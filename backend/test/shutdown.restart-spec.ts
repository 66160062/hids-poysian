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

// These tests stop the server, so they cannot share the one from the global setup.
describe('stopping the server', () => {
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

  it('renders the report of a defect that was added just before', async () => {
    const place = await createDefectPlace(admin.token);
    await must(
      call(
        'patch',
        `/inspection-rounds/${round.roundId}/confirm-inspection`,
        inspector.token,
      ),
    );
    const before = await eventually(storedReportUrl, 'the first report');
    await must(postDefect(inspector.token, round.roundId, place, 'ฝ้ารั่ว'));

    await stack.stopServer();
    await stack.startServer();

    await eventually(
      async () => (await storedReportUrl()) !== before,
      'the report that the restart interrupted',
    );
  });
});
