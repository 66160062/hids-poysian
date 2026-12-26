import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { MailService } from './mail.service';

jest.mock('nodemailer');

// ConfigService returns environment variables as strings.
const connectWith = (env: Record<string, string>) => {
  const config = new ConfigService({
    SMTP_HOST: 'smtp.hids.test',
    SMTP_USER: 'noreply@hids.test',
    SMTP_PASS: 'test-only',
    ...env,
  });
  new MailService(config).onModuleInit();
  return jest.mocked(nodemailer.createTransport).mock.calls.at(-1)?.[0];
};

describe('MailService connection', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  it('starts on STARTTLS port 587 when SMTP_PORT is not set', () => {
    expect(connectWith({})).toMatchObject({ port: 587, secure: false });
  });

  it('keeps STARTTLS on the port that SMTP_PORT names', () => {
    expect(connectWith({ SMTP_PORT: '2525' })).toMatchObject({
      port: 2525,
      secure: false,
    });
  });

  it('uses TLS from the first byte on port 465', () => {
    expect(connectWith({ SMTP_PORT: '465' })).toMatchObject({
      port: 465,
      secure: true,
    });
  });
});
