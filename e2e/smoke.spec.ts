import { expect, type Page, test } from '@playwright/test';
import {
  type Account,
  assignInspector,
  call,
  createAccount,
  createDefectPlace,
  createJob,
  createRound,
  eventually,
  type Job,
  listDefects,
  loginAsSuperAdmin,
  must,
  PASSWORD,
  type Round,
  sentEmails,
} from '../backend/test/support/api';

const DEFECT_NOTE = 'ผนังแตกร้าวใกล้หน้าต่าง';
const PHOTO = 'Frontend/src/assets/Logos/PoysianLogo.png';

// The fonts come from Google. Everything else has to work without the internet.
test.beforeEach(({ context }) =>
  context.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort()),
);

const logIn = async (page: Page, email: string, password = PASSWORD) => {
  await page.goto('/#/login');
  await page.getByPlaceholder('อีเมล').fill(email);
  await page.getByPlaceholder('รหัสผ่าน').fill(password);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
};

const confirm = (page: Page, label: string) =>
  page.getByRole('dialog').getByRole('button', { name: label, exact: true }).click();

const pickFirst = async (page: Page, label: string) => {
  // Quasar covers the input with its own field, so click the field like a user does.
  await page.locator('.q-field', { has: page.getByLabel(label, { exact: true }) }).click();
  await page.getByRole('option').first().click();
};

test('a wrong password shows an error and stays on the login page', async ({ page }) => {
  await logIn(page, 'nobody@hids.test', 'wrong');

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/#\/login/);
});

test('using the app renews the session, and leaving it idle ends it', async ({ page }) => {
  const inspector = await createAccount(await loginAsSuperAdmin(), 'inspector');
  await page.clock.install();
  await logIn(page, inspector.email);
  await expect(page).toHaveURL(/#\/inspector/);

  await page.clock.fastForward('01:00:00');
  const [renewal] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith('/auth/renew')),
    page.keyboard.press('Shift'),
  ]);
  expect(renewal.status()).toBe(201);
  const { access_token: renewed } = (await renewal.json()) as { access_token: string };
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('token')))
    .toContain(renewed);

  await page.clock.fastForward('09:00:00');
  await page.goto('/#/inspector/profile');
  await expect(page).toHaveURL(/#\/login/);
});

test('the address data loads once the office types an address, not before', async ({ page }) => {
  const admin = await createAccount(await loginAsSuperAdmin(), 'admin');
  const addressFiles: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('thai_address')) addressFiles.push(request.url());
  });
  await logIn(page, admin.email);
  await expect(page).toHaveURL(/#\/admin/);
  await page.goto('/#/admin/work/create');
  const subDistrict = page.getByPlaceholder(/^ตำบล/);
  await expect(subDistrict).toBeVisible();
  expect(addressFiles).toEqual([]);

  await subDistrict.fill('แสนสุข');
  await page.getByText('เมืองชลบุรี » ชลบุรี » 20130').click();

  await expect(page.getByPlaceholder(/^จังหวัด/)).toHaveValue('ชลบุรี');
  expect(addressFiles).toHaveLength(1);
});

test('an inspection goes from the inspector to the customer', async ({ page, browser }) => {
  let admin!: Account;
  let inspector!: Account;
  let job!: Job;
  let round!: Round;

  await test.step('the office has scheduled a round for today', async () => {
    const superAdmin = await loginAsSuperAdmin();
    admin = await createAccount(superAdmin, 'admin');
    inspector = await createAccount(superAdmin, 'inspector');
    await createDefectPlace(admin.token);
    const { templateId } = await must<{ templateId: number }>(
      call('post', '/summary-templates', admin.token).send({
        category: 'ระบบไฟฟ้า',
        label: 'มิเตอร์ไฟ',
      }),
    );
    await must(
      call('post', '/summary-template-options', admin.token).send({ templateId, value: 'ปกติ' }),
    );
    job = await createJob(admin.token);
    await assignInspector(admin.token, job.jobId, inspector.id);
    round = await createRound(admin.token, job.jobId);
  });

  await test.step('the inspector opens the round from the dashboard', async () => {
    await logIn(page, inspector.email);
    await page.getByText(job.projectName).click();
    await page.getByRole('button', { name: 'เริ่มตรวจบ้าน' }).click();
  });

  await test.step('the inspector records a defect with a photo', async () => {
    await page.getByRole('button', { name: 'เพิ่มรายการตรวจ' }).click();
    await page.locator('input[type=file]').first().setInputFiles(PHOTO);
    await pickFirst(page, 'ประเภทห้อง');
    await pickFirst(page, 'ชั้น');
    await page.getByRole('button', { name: 'ถัดไป' }).click();
    await pickFirst(page, 'ประเภทงาน');
    await pickFirst(page, 'เลือกประเภทตำหนิ');
    await page.keyboard.press('Escape');
    await page.getByLabel('หมายเหตุ').fill(DEFECT_NOTE);
    await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
    // The form stays open for the next defect, and the upload finishes in the background.
    await expect
      .poll(async () => (await listDefects(inspector.token, round.roundId)).length)
      .toBe(1);
    await page.goBack();
  });

  await test.step('the inspector confirms the inspection and the summary', async () => {
    await page.getByRole('button', { name: 'บันทึกการแก้ไขการตรวจ' }).click();
    await confirm(page, 'ยืนยัน');
    await page.getByRole('button', { name: 'สรุปรายงาน', exact: true }).click();
    await page.getByText('ระบบไฟฟ้า').click();
    await page.getByRole('radio', { name: 'ปกติ' }).click();
    await page.getByRole('button', { name: 'บันทึกรายงาน' }).click();
    await confirm(page, 'ยืนยัน');
  });

  await test.step('the inspector submits the round for approval', async () => {
    await page.getByRole('button', { name: 'ส่งอนุมัติการตรวจ' }).click();
    await confirm(page, 'ยืนยัน');
    await expect(
      page.getByRole('button', { name: 'ส่งอนุมัติการตรวจเรียบร้อยแล้ว' }),
    ).toBeVisible();
  });

  await test.step('the admin approves it', async () => {
    const adminPage = await (await browser.newContext()).newPage();
    await logIn(adminPage, admin.email);
    await expect(adminPage).toHaveURL(/#\/admin/);
    await adminPage.goto(`/#/admin/work/ins/${job.jobId}`);
    await adminPage.getByRole('button', { name: 'อนุมัติ', exact: true }).click();
    await confirm(adminPage, 'อนุมัติ');
    await expect(adminPage.getByRole('button', { name: 'อนุมัติแล้ว' })).toBeVisible();
  });

  await test.step('the customer gets the report by email', async () => {
    const email = await eventually(
      async () => (await sentEmails(job.customerEmail))[0],
      'the approval email',
    );
    expect(email.raw).toContain('JVBERi0');
  });

  await test.step('the customer sees the defect through the share link', async () => {
    const { code } = await must<{ code: string }>(
      call('post', `/auth/share-code/${job.jobId}`, admin.token).send({}),
    );
    const customerPage = await (await browser.newContext()).newPage();
    await customerPage.goto(`/#/s/${code}`);
    await expect(customerPage.getByText(job.projectName)).toBeVisible();
    await customerPage.goto('/#/customer/defect');
    await expect(customerPage.getByText(DEFECT_NOTE)).toBeVisible();
  });
});
