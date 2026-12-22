import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsSelect, Repository } from 'typeorm';
import { Notification, NotificationType } from './entities/notification.entity';

const MAX_NOTIFICATIONS_LIMIT = 100;

const NOTIFICATION_LIST_SELECT: FindOptionsSelect<Notification> = {
  notificationId: true,
  type: true,
  message: true,
  messageEn: true,
  isRead: true,
  recipientRole: true,
  createdAt: true,
  job: {
    jobId: true,
    inspectionType: true,
    projectName: true,
    projectNameEn: true,
    status: true,
  },
  round: {
    roundId: true,
    roundNumber: true,
  },
};

export interface CreateNotificationInput {
  type: NotificationType;
  message: string;
  messageEn?: string;
  recipientRole?: string;
  recipientUserId?: number;
  jobId?: number;
  roundId?: number;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
  ) {}

  // การสร้างแจ้งเตือนต้องไม่ทำให้ flow หลัก (ยื่นอนุมัติ ฯลฯ) ล้มเหลว
  async create(input: CreateNotificationInput): Promise<Notification | null> {
    try {
      const notification = this.notificationsRepo.create({
        type: input.type,
        message: input.message,
        messageEn: input.messageEn ?? null,
        recipientRole: input.recipientRole ?? null,
        recipientUser: input.recipientUserId
          ? { id: input.recipientUserId }
          : null,
        job: input.jobId ? { jobId: input.jobId } : null,
        round: input.roundId ? { roundId: input.roundId } : null,
      });
      return await this.notificationsRepo.save(notification);
    } catch (error) {
      this.logger.error('สร้างการแจ้งเตือนไม่สำเร็จ', error as Error);
      return null;
    }
  }

  findForRole(role: string): Promise<Notification[]> {
    return this.notificationsRepo.find({
      where: { recipientRole: role },
      relations: { job: true, round: true },
      select: NOTIFICATION_LIST_SELECT,
      order: { createdAt: 'DESC' },
      take: MAX_NOTIFICATIONS_LIMIT,
    });
  }

  findForUser(userId: number): Promise<Notification[]> {
    return this.notificationsRepo.find({
      where: { recipientUser: { id: userId } },
      relations: { job: true, round: true },
      select: NOTIFICATION_LIST_SELECT,
      order: { createdAt: 'DESC' },
      take: MAX_NOTIFICATIONS_LIMIT,
    });
  }

  countUnreadForRole(role: string): Promise<number> {
    return this.notificationsRepo.count({
      where: { recipientRole: role, isRead: false },
    });
  }

  countUnreadForUser(userId: number): Promise<number> {
    return this.notificationsRepo.count({
      where: { recipientUser: { id: userId }, isRead: false },
    });
  }

  async setRead(id: number, isRead: boolean): Promise<Notification> {
    const notification = await this.notificationsRepo.findOneBy({
      notificationId: id,
    });
    if (!notification) {
      throw new NotFoundException(`Notification #${id} not found`);
    }
    notification.isRead = isRead;
    return this.notificationsRepo.save(notification);
  }

  async markAllReadForRole(role: string) {
    await this.notificationsRepo.update(
      { recipientRole: role, isRead: false },
      { isRead: true },
    );
  }

  async markAllReadForUser(userId: number) {
    await this.notificationsRepo.update(
      { recipientUser: { id: userId }, isRead: false },
      { isRead: true },
    );
  }

  async remove(id: number): Promise<Notification> {
    const notification = await this.notificationsRepo.findOneBy({
      notificationId: id,
    });
    if (!notification) {
      throw new NotFoundException(`Notification #${id} not found`);
    }
    return this.notificationsRepo.remove(notification);
  }
}
