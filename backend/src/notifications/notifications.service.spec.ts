import { NotFoundException } from '@nestjs/common';
import { FindManyOptions, Repository } from 'typeorm';
import { NotificationsService } from './notifications.service';
import { Notification, NotificationType } from './entities/notification.entity';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let repo: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOneBy: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(() => {
    repo = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn((value: unknown) => Promise.resolve(value)),
      find: jest.fn().mockResolvedValue([]),
      findOneBy: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      remove: jest.fn((value: unknown) => Promise.resolve(value)),
    };
    service = new NotificationsService(
      repo as unknown as Repository<Notification>,
    );
  });

  describe('create', () => {
    it('stores the English message next to the Thai one', async () => {
      const result = await service.create({
        type: NotificationType.INFO,
        message: 'คุณได้รับมอบหมายงานตรวจ: โครงการ A',
        messageEn: 'You have been assigned an inspection job: Project A',
        recipientUserId: 4,
        jobId: 9,
      });

      expect(result).toMatchObject({
        message: 'คุณได้รับมอบหมายงานตรวจ: โครงการ A',
        messageEn: 'You have been assigned an inspection job: Project A',
        recipientUser: { id: 4 },
        job: { jobId: 9 },
      });
    });

    it('stores null for the English message when the caller gives none', async () => {
      const result = await service.create({
        type: NotificationType.ALERT,
        message: 'ข้อความไทย',
        recipientRole: 'admin',
      });

      expect(result).toMatchObject({ messageEn: null, recipientRole: 'admin' });
    });

    it('returns null instead of throwing when saving fails', async () => {
      repo.save.mockRejectedValue(new Error('db down'));

      await expect(
        service.create({ type: NotificationType.INFO, message: 'x' }),
      ).resolves.toBeNull();
    });
  });

  describe('findForRole and findForUser', () => {
    function assertSafeQueryOptions(options: FindManyOptions<Notification>) {
      expect(options.take).toBeGreaterThan(0);
      expect(options.take).toBeLessThanOrEqual(100);
      expect(options.order).toEqual({ createdAt: 'DESC' });

      const select = options.select as Record<string, unknown> | undefined;
      expect(select).toBeDefined();

      // Frontend fields required on notification itself
      expect(select).toMatchObject({
        notificationId: true,
        type: true,
        message: true,
        messageEn: true,
        isRead: true,
        createdAt: true,
      });

      // Explicit select on job relation: include Frontend fields, exclude sensitive secrets
      const jobSelect = select?.job as Record<string, unknown> | undefined;
      expect(jobSelect).toBeDefined();
      expect(jobSelect).toMatchObject({
        jobId: true,
        inspectionType: true,
      });
      expect(jobSelect).not.toHaveProperty('customerShareCode');
      expect(jobSelect).not.toHaveProperty('contractorShareToken');
      expect(jobSelect).not.toHaveProperty('contractorShareGeneration');
      expect(jobSelect).not.toHaveProperty('contractorShareEnabled');

      // Explicit select on round relation: include Frontend fields, exclude tokens
      const roundSelect = select?.round as Record<string, unknown> | undefined;
      expect(roundSelect).toBeDefined();
      expect(roundSelect).toMatchObject({
        roundId: true,
      });
      expect(roundSelect).not.toHaveProperty('customerToken');
      expect(roundSelect).not.toHaveProperty('contractorToken');
    }

    it('bounds findForRole with a safe take limit and explicit non-sensitive select', async () => {
      await service.findForRole('admin');

      expect(repo.find).toHaveBeenCalledTimes(1);
      const options = (
        repo.find.mock.calls[0] as [FindManyOptions<Notification>]
      )[0];
      expect(options.where).toEqual({ recipientRole: 'admin' });
      assertSafeQueryOptions(options);
    });

    it('bounds findForUser with a safe take limit and explicit non-sensitive select', async () => {
      await service.findForUser(42);

      expect(repo.find).toHaveBeenCalledTimes(1);
      const options = (
        repo.find.mock.calls[0] as [FindManyOptions<Notification>]
      )[0];
      expect(options.where).toEqual({ recipientUser: { id: 42 } });
      assertSafeQueryOptions(options);
    });
  });

  describe('setRead', () => {
    it('updates isRead and saves when notification exists', async () => {
      const existing = { notificationId: 7, isRead: false };
      repo.findOneBy.mockResolvedValue(existing);

      const updated = await service.setRead(7, true);

      expect(repo.findOneBy).toHaveBeenCalledWith({ notificationId: 7 });
      expect(existing.isRead).toBe(true);
      expect(repo.save).toHaveBeenCalledWith(existing);
      expect(updated).toBe(existing);
    });

    it('throws NotFoundException when notification does not exist', async () => {
      repo.findOneBy.mockResolvedValue(null);

      await expect(service.setRead(999, true)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('removes the notification when it exists', async () => {
      const existing = { notificationId: 7 };
      repo.findOneBy.mockResolvedValue(existing);

      await service.remove(7);

      expect(repo.findOneBy).toHaveBeenCalledWith({ notificationId: 7 });
      expect(repo.remove).toHaveBeenCalledWith(existing);
    });

    it('throws NotFoundException when notification does not exist', async () => {
      repo.findOneBy.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repo.remove).not.toHaveBeenCalled();
    });
  });
});
