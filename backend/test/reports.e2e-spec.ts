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

interface Report {
  url: string | null;
  generatedAt: string | null;
  isStale: boolean;
}

describe('PDF report', () => {
  let admin: Account;
  let inspector: Account;
  let job: Job;
  let round: Round;

  const freshReport = () =>
    eventually(async () => {
      const report = await must<Report>(
        call('get', `/inspection-rounds/${round.roundId}/report`, admin.token),
      );
      return report.url && !report.isStale ? report : null;
    }, 'a fresh report');

  beforeAll(async () => {
    const superAdmin = await loginAsSuperAdmin();
    [admin, inspector] = await Promise.all([
      createAccount(superAdmin, 'admin'),
      createAccount(superAdmin, 'inspector'),
    ]);
  });

  beforeEach(async () => {
    job = await createJob(admin.token);
    await assignInspector(admin.token, job.jobId, inspector.id);
    round = await createRound(admin.token, job.jobId);
  });

  it('is rendered after the inspection is confirmed and reused until the data changes', async () => {
    const place = await createDefectPlace(admin.token);
    await must(
      call(
        'patch',
        `/inspection-rounds/${round.roundId}/confirm-inspection`,
        inspector.token,
      ),
    );
    const first = await freshReport();

    const pdf = await fetch(first.url as string);
    expect(pdf.headers.get('content-type')).toBe('application/pdf');
    expect(Buffer.from(await pdf.arrayBuffer()).toString('latin1', 0, 5)).toBe(
      '%PDF-',
    );
    expect(await freshReport()).toEqual(first);

    await must(postDefect(inspector.token, round.roundId, place, 'ฝ้ารั่ว'));

    const second = await freshReport();
    expect(second.url).not.toBe(first.url);
  });

  it('is emailed to the customer as a PDF once the round is approved', async () => {
    await submitRound(inspector.token, round.roundId);
    await must(
      call('patch', `/inspection-rounds/${round.roundId}/approve`, admin.token),
    );

    const email = await eventually(
      async () => (await sentEmails(job.customerEmail))[0],
      'the approval email',
    );

    expect(email.raw).toContain('Content-Type: application/pdf');
    // The attachment is base64, and "JVBERi0" is how "%PDF-" starts in base64.
    expect(email.raw).toContain('JVBERi0');
  });
});
