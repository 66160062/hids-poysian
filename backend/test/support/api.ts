import { randomUUID } from 'crypto';
import request, { Test } from 'supertest';
import { SentEmail } from './fake-services';
import { SUPER_ADMIN } from './test-database';

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';

const apiUrl = (): string => {
  const url = process.env.E2E_API_URL;
  if (!url) throw new Error('E2E_API_URL is not set by the global setup');
  return url;
};

export const call = (method: Method, path: string, token?: string): Test => {
  const test = request(apiUrl())[method](path);
  return token ? test.set('Authorization', `Bearer ${token}`) : test;
};

/** Creates or changes something the test depends on, and fails at once when the API refuses. */
export const must = async <T>(test: Test): Promise<T> => {
  const response = await test;
  if (response.status >= 300) {
    throw new Error(
      `${test.method} ${test.url} -> ${response.status} ${response.text}`,
    );
  }
  return response.body as T;
};

export const unique = (label: string): string =>
  `${label}-${randomUUID().slice(0, 8)}`;

export const PASSWORD = 'a-test-password';

export const login = async (
  email: string,
  password = PASSWORD,
): Promise<string> => {
  const body = await must<{ access_token: string }>(
    call('post', '/auth/login').send({ email, password }),
  );
  return body.access_token;
};

export const loginAsSuperAdmin = (): Promise<string> =>
  login(SUPER_ADMIN.email, SUPER_ADMIN.password);

export interface Account {
  id: number;
  email: string;
  token: string;
}

export const createAccount = async (
  adminToken: string,
  role: 'admin' | 'inspector',
): Promise<Account> => {
  const email = `${unique(role)}@hids.test`;
  const user = await must<{ id: number }>(
    call('post', '/users', adminToken).send({
      fullName: `ผู้ใช้ ${role}`,
      phoneNumber: '0811111111',
      email,
      password: PASSWORD,
      role,
    }),
  );
  return { id: user.id, email, token: await login(email) };
};

export interface Job {
  jobId: number;
  projectName: string;
  customerEmail: string;
  contractorId: number;
}

export const createJob = async (adminToken: string): Promise<Job> => {
  const post = <T>(path: string, body: object) =>
    must<T>(call('post', path, adminToken).send(body));
  const customerEmail = `${unique('customer')}@hids.test`;

  const [customer, address, houseType, contractor] = await Promise.all([
    post<{ customerId: number }>('/customers', {
      fullName: 'ลูกค้า ทดสอบ',
      phoneNumber: '0822222222',
      email: customerEmail,
      lineId: 'line-customer',
    }),
    post<{ addressId: number }>('/addresses', {
      houseNumber: '1/1',
      floor: '2',
      soi: '-',
      subDistrict: 'แสนสุข',
      district: 'เมืองชลบุรี',
      province: 'ชลบุรี',
      postalCode: '20130',
    }),
    post<{ house_type_id: number }>('/house-types', { name: unique('บ้าน') }),
    post<{ contractorId: number }>('/contractors', {
      fullName: 'ผู้รับเหมา ทดสอบ',
      phoneNumber: '0833333333',
    }),
  ]);

  const projectName = unique('โครงการ');
  const job = await post<{ jobId: number }>('/inspection-jobs', {
    customerId: customer.customerId,
    addressId: address.addressId,
    houseTypeId: houseType.house_type_id,
    contractorId: contractor.contractorId,
    inspectionType: 'DEFECT_INSPECTION',
    projectName,
    locationCoordinate: '13.28,100.92',
    usableArea: 120,
  });
  return {
    jobId: job.jobId,
    projectName,
    customerEmail,
    contractorId: contractor.contractorId,
  };
};

export interface Round {
  roundId: number;
  status: string;
  roundNumber: number;
}

export const createRound = (
  adminToken: string,
  jobId: number,
  roundNumber = 1,
): Promise<Round> =>
  must<Round>(
    call('post', '/inspection-rounds', adminToken).send({
      jobId,
      roundNumber,
      scheduledDate: new Date().toISOString(),
    }),
  );

export const assignInspector = (
  adminToken: string,
  jobId: number,
  inspectorId: number,
): Promise<unknown> =>
  must(
    call('post', '/job-assignments', adminToken).send({ jobId, inspectorId }),
  );

export interface DefectPlace {
  roomId: number;
  floorId: number;
  subCategoryId: number;
}

export const createDefectPlace = async (
  adminToken: string,
): Promise<DefectPlace> => {
  const post = <T>(path: string, body: object) =>
    must<T>(call('post', path, adminToken).send(body));
  const [room, floor, category] = await Promise.all([
    post<{ roomId: number }>('/rooms', { roomName: unique('ห้อง') }),
    post<{ floorId: number }>('/floor', { label: unique('ชั้น') }),
    post<{ categoryId: number }>('/defect-categories', {
      name: unique('หมวด'),
    }),
  ]);
  const subCategory = await post<{ subCategoryId: number }>(
    '/defect-sub-categories',
    { categoryId: category.categoryId, name: unique('หมวดย่อย') },
  );
  return {
    roomId: room.roomId,
    floorId: floor.floorId,
    subCategoryId: subCategory.subCategoryId,
  };
};

export interface DefectItem {
  defectId: number;
  description: string;
  status: string;
  imageUrl: string;
}

export const postDefect = (
  token: string,
  roundId: number,
  place: DefectPlace,
  description: string,
): Test =>
  call('post', '/defects', token)
    .field('roundId', roundId)
    .field('roomId', place.roomId)
    .field('floorId', place.floorId)
    .field('subCategoryIds', String(place.subCategoryId))
    .field('severity', 'Major')
    .field('description', description);

export const listDefects = (
  token: string,
  roundId: number,
): Promise<DefectItem[]> =>
  must<DefectItem[]>(call('get', `/defects/round/${roundId}`, token));

/** Takes a scheduled round to SUBMITTED the way an inspector does. */
export const submitRound = async (
  token: string,
  roundId: number,
): Promise<Round> => {
  const step = (name: string) =>
    must<Round>(call('patch', `/inspection-rounds/${roundId}/${name}`, token));
  await step('confirm-inspection');
  await step('confirm-summary');
  return step('submit');
};

export const sentEmails = async (to: string): Promise<SentEmail[]> => {
  const response = await fetch(`${process.env.E2E_FAKES_URL}/__test/emails`);
  const emails = (await response.json()) as SentEmail[];
  return emails.filter((email) => email.to.includes(to));
};

export const eventually = async <T>(
  read: () => Promise<T | null | undefined | false>,
  what: string,
  timeoutMs = 40_000,
): Promise<T> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await new Promise((done) => setTimeout(done, 300));
  }
  throw new Error(`Timed out waiting for ${what}`);
};
