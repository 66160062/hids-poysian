import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { ROUND_LIST_COLUMNS } from 'src/inspection-rounds/round-list-columns';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateInspectionJobDto } from './dto/create-inspection-job.dto';
import { UpdateInspectionJobDto } from './dto/update-inspection-job.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { InspectionJob } from './entities/inspection-job.entity';
import { Repository, DataSource } from 'typeorm';
import { Customer } from 'src/customers/entities/customer.entity';
import { Address } from 'src/addresses/entities/address.entity';
import { HouseType } from 'src/house-types/entities/house-type.entity';
import { Contractor } from 'src/contractor/entities/contractor.entity';
import { InspectionJobStatus } from './enums/inspection-job-status.enum';
import { Branch } from 'src/branches/entities/branch.entity';

const findLatestRound = (
  rounds: InspectionRound[] | undefined,
): InspectionRound | undefined =>
  [...(rounds ?? [])].sort(
    (a, b) =>
      (b.roundNumber ?? 0) - (a.roundNumber ?? 0) ||
      (b.roundId ?? 0) - (a.roundId ?? 0),
  )[0];

@Injectable()
export class InspectionJobsService {
  constructor(
    @InjectRepository(InspectionJob)
    private readonly inspectionsRepo: Repository<InspectionJob>,
    @InjectRepository(Customer)
    private readonly customersRepo: Repository<Customer>,
    @InjectRepository(Address)
    private readonly addressesRepo: Repository<Address>,
    @InjectRepository(HouseType)
    private readonly houseTypesRepo: Repository<HouseType>,
    @InjectRepository(Contractor)
    private readonly contractorsRepo: Repository<Contractor>,
    @InjectRepository(Branch)
    private readonly branchesRepo: Repository<Branch>,
    private readonly dataSource: DataSource,
  ) {}

  /** ชื่อโครงการซ้ำกับงานอื่นหรือไม่ (ไม่สนตัวพิมพ์เล็ก/ใหญ่และช่องว่างหัวท้าย) */
  async isProjectNameTaken(name: string, excludeJobId?: number) {
    const trimmed = name?.trim();
    if (!trimmed) return false;
    const query = this.inspectionsRepo
      .createQueryBuilder('job')
      .where('LOWER(TRIM(job.projectName)) = LOWER(:name)', { name: trimmed });
    if (excludeJobId) {
      query.andWhere('job.jobId != :excludeJobId', { excludeJobId });
    }
    return (await query.getCount()) > 0;
  }

  private async assertProjectNameAvailable(
    name: string,
    excludeJobId?: number,
  ) {
    if (await this.isProjectNameTaken(name, excludeJobId)) {
      throw new ConflictException(`มีงานชื่อ "${name.trim()}" อยู่แล้ว`);
    }
  }

  async create(
    createInspectionJobDto: CreateInspectionJobDto,
    userId?: number,
  ) {
    await this.assertProjectNameAvailable(createInspectionJobDto.projectName);

    const customer = await this.customersRepo.findOneBy({
      customerId: createInspectionJobDto.customerId,
    });
    if (!customer)
      throw new NotFoundException(
        `ไม่พบลูกค้า ID ${createInspectionJobDto.customerId}`,
      );

    const address = await this.addressesRepo.findOneBy({
      addressId: createInspectionJobDto.addressId,
    });
    if (!address)
      throw new NotFoundException(
        `ไม่พบที่อยู่ ID ${createInspectionJobDto.addressId}`,
      );

    const houseType = await this.houseTypesRepo.findOneBy({
      house_type_id: createInspectionJobDto.houseTypeId,
    });
    if (!houseType)
      throw new NotFoundException(
        `ไม่พบประเภทบ้าน ID ${createInspectionJobDto.houseTypeId}`,
      );

    let contractor: Contractor | null = null;
    if (createInspectionJobDto.contractorId) {
      contractor = await this.contractorsRepo.findOneBy({
        contractorId: createInspectionJobDto.contractorId,
      });
      if (!contractor)
        throw new NotFoundException(
          `ไม่พบผู้รับเหมา ID ${createInspectionJobDto.contractorId}`,
        );
    }

    let branch: Branch | null = null;
    if (createInspectionJobDto.branchId) {
      branch = await this.branchesRepo.findOneBy({
        branchId: createInspectionJobDto.branchId,
      });
      if (!branch || branch.status !== 'active')
        throw new NotFoundException(
          `ไม่พบบริษัท/สาขา ID ${createInspectionJobDto.branchId}`,
        );
    }

    const inspectionJob = this.inspectionsRepo.create({
      ...createInspectionJobDto,
      status: createInspectionJobDto.status ?? 'Draft',
      branchId:
        typeof createInspectionJobDto.branchId === 'number' &&
        Number.isInteger(createInspectionJobDto.branchId) &&
        createInspectionJobDto.branchId > 0
          ? createInspectionJobDto.branchId
          : null,
      customer,
      address,
      houseType,
      contractor: contractor ?? undefined,
      branch: branch ?? undefined,
      createdBy: userId ? { id: userId } : undefined,
    });
    return this.inspectionsRepo.save(inspectionJob);
  }

  async findAll(
    page = 1,
    limit = 10,
    status?: InspectionJobStatus,
    search?: string,
    type?: string,
    sort?: 'asc' | 'desc',
    inspectionType?: string,
    branchId?: number,
  ) {
    limit = Math.min(limit, 100);
    const selectedBranchId =
      typeof branchId === 'number' && Number.isInteger(branchId) && branchId > 0
        ? branchId
        : undefined;
    const query = this.inspectionsRepo
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.customer', 'customer')
      .leftJoinAndSelect('job.address', 'address')
      .leftJoinAndSelect('job.houseType', 'houseType')
      .leftJoinAndSelect('job.contractor', 'contractor')
      .leftJoinAndSelect('job.branch', 'branch')
      .leftJoin('job.rounds', 'rounds')
      .addSelect(ROUND_LIST_COLUMNS.map((column) => `rounds.${column}`));

    if (status && (status as string) !== 'all') {
      query.andWhere('job.status = :status', { status });
    }

    if (selectedBranchId) {
      query.andWhere('job.branchId = :branchId', {
        branchId: selectedBranchId,
      });
    }

    if (type && type !== 'ทั้งหมด') {
      query.andWhere('houseType.name = :type', { type });
    }

    if (inspectionType && inspectionType !== 'ทั้งหมด') {
      const dbType =
        inspectionType === 'งานก่อสร้าง'
          ? 'CONSTRUCTION_INSPECTION'
          : 'DEFECT_INSPECTION';
      const thaiType =
        inspectionType === 'งานก่อสร้าง' ? 'ตรวจก่อสร้าง' : 'ตรวจ Defect';
      const engType =
        inspectionType === 'งานก่อสร้าง' ? 'Construction' : 'Defect';
      query.andWhere(
        '(job.inspectionType = :dbType OR job.inspectionType = :thaiType OR job.inspectionType = :engType)',
        { dbType, thaiType, engType },
      );
    }

    if (search) {
      query.andWhere(
        '(LOWER(job.projectName) LIKE LOWER(:search) OR LOWER(customer.fullName) LIKE LOWER(:search))',
        { search: `%${search}%` },
      );
    }

    query
      .addSelect(
        `CASE 
          WHEN job.status = 'Pending' THEN 1
          WHEN job.status = 'Active' THEN 2
          WHEN job.status = 'Draft' THEN 3
          WHEN job.status = 'Completed' THEN 4
          WHEN job.status = 'Locked' THEN 5
          WHEN job.status = 'Cancelled' THEN 6
          ELSE 7
        END`,
        'status_order',
      )
      .orderBy('status_order', 'ASC')
      .addOrderBy('job.jobId', sort === 'asc' ? 'ASC' : 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await query.getManyAndCount();

    // Fetch defect stats across ALL rounds (informational contractorProgress)
    // and open defects in the latest round (for isReadyForRound2)
    const progress = await this.computeRoundProgress(data);
    const enrichedData = data.map((job, index) => ({
      ...job,
      ...progress[index],
    }));

    return {
      data: enrichedData,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: number) {
    const job = await this.inspectionsRepo.findOne({
      where: { jobId: id },
      relations: [
        'customer',
        'address',
        'houseType',
        'contractor',
        'branch',
        'createdBy',
        'rounds',
      ],
    });
    if (!job) throw new NotFoundException(`ไม่พบงานตรวจ ID ${id}`);

    const [progress] = await this.computeRoundProgress([job]);
    return { ...job, ...progress };
  }

  /**
   * คำนวณ contractorProgress (ตัวเลขข้อมูลเสริม) และ isReadyForRound2 (พร้อมเปิดรอบถัดไปหรือไม่)
   * โดยไม่ผูก isReadyForRound2 กับเกณฑ์การซ่อมของผู้รับเหมา (50%) อีกต่อไป:
   * พร้อมเปิดรอบถัดไปเมื่องานยังไม่ Completed, รอบล่าสุดเป็น APPROVED และยังมี defect ที่ยังไม่ verified
   */
  private async computeRoundProgress(jobs: InspectionJob[]): Promise<
    {
      contractorProgress: number;
      isReadyForRound2: boolean;
    }[]
  > {
    const latestRounds = jobs.map((job) => findLatestRound(job.rounds));
    const latestRoundIds = latestRounds.flatMap((round) =>
      round ? [round.roundId] : [],
    );
    const rows: {
      latest_round_id: number;
      total: string;
      repaired: string;
      latest_open: string;
    }[] = latestRoundIds.length
      ? await this.dataSource.query(
          `SELECT
            latest.round_id AS latest_round_id,
            COUNT(*) AS total,
            COUNT(*) FILTER (WHERE d.status IN ('repaired', 'verified')) AS repaired,
            COUNT(*) FILTER (WHERE d.round_id = latest.round_id AND d.status <> 'verified') AS latest_open
           FROM inspection_round latest
           INNER JOIN inspection_round r ON r.job_id = latest.job_id
           INNER JOIN defect d ON d.round_id = r.round_id
           WHERE latest.round_id = ANY($1)
           GROUP BY latest.round_id`,
          [latestRoundIds],
        )
      : [];
    const countsByRound = new Map(
      rows.map((row) => [Number(row.latest_round_id), row]),
    );

    return jobs.map((job, index) => {
      const latestRound = latestRounds[index];
      if (!latestRound) {
        return { contractorProgress: 0, isReadyForRound2: false };
      }
      // A job without defects has no row here.
      const counts = countsByRound.get(latestRound.roundId);
      return {
        contractorProgress: counts
          ? (Number(counts.repaired) / Number(counts.total)) * 100
          : 100,
        isReadyForRound2:
          job.status !== InspectionJobStatus.Completed &&
          latestRound.status === 'APPROVED' &&
          Number(counts?.latest_open ?? 0) > 0,
      };
    });
  }

  async update(id: number, updateInspectionJobDto: UpdateInspectionJobDto) {
    const inspectionJob = await this.inspectionsRepo.findOneBy({ jobId: id });
    if (!inspectionJob) throw new NotFoundException(`ไม่พบงานตรวจ ID ${id}`);

    if (inspectionJob.status === InspectionJobStatus.Locked) {
      throw new ForbiddenException('Locked jobs cannot be edited');
    }

    if (updateInspectionJobDto.customerId) {
      const customer = await this.customersRepo.findOneBy({
        customerId: updateInspectionJobDto.customerId,
      });
      if (!customer)
        throw new NotFoundException(
          `ไม่พบลูกค้า ID ${updateInspectionJobDto.customerId}`,
        );
      inspectionJob.customer = customer;
    }

    if (updateInspectionJobDto.addressId) {
      const address = await this.addressesRepo.findOneBy({
        addressId: updateInspectionJobDto.addressId,
      });
      if (!address)
        throw new NotFoundException(
          `ไม่พบที่อยู่ ID ${updateInspectionJobDto.addressId}`,
        );
      inspectionJob.address = address;
    }

    if (updateInspectionJobDto.houseTypeId) {
      const houseType = await this.houseTypesRepo.findOneBy({
        house_type_id: updateInspectionJobDto.houseTypeId,
      });
      if (!houseType)
        throw new NotFoundException(
          `ไม่พบประเภทบ้าน ID ${updateInspectionJobDto.houseTypeId}`,
        );
      inspectionJob.houseType = houseType;
    }

    if (updateInspectionJobDto.contractorId) {
      const contractor = await this.contractorsRepo.findOneBy({
        contractorId: updateInspectionJobDto.contractorId,
      });
      if (!contractor)
        throw new NotFoundException(
          `ไม่พบผู้รับเหมา ID ${updateInspectionJobDto.contractorId}`,
        );
      inspectionJob.contractor = contractor;
    }

    // Assign only scalar column fields — NOT relation IDs (those are handled above as relations)
    if (updateInspectionJobDto.inspectionType !== undefined)
      inspectionJob.inspectionType = updateInspectionJobDto.inspectionType;
    if (updateInspectionJobDto.projectName !== undefined) {
      if (
        updateInspectionJobDto.projectName.trim().toLowerCase() !==
        inspectionJob.projectName?.trim().toLowerCase()
      ) {
        await this.assertProjectNameAvailable(
          updateInspectionJobDto.projectName,
          id,
        );
      }
      inspectionJob.projectName = updateInspectionJobDto.projectName;
    }
    if (updateInspectionJobDto.projectNameEn !== undefined)
      inspectionJob.projectNameEn =
        updateInspectionJobDto.projectNameEn || null;
    if (updateInspectionJobDto.locationCoordinate !== undefined)
      inspectionJob.locationCoordinate =
        updateInspectionJobDto.locationCoordinate;
    if (updateInspectionJobDto.usableArea !== undefined)
      inspectionJob.usableArea = updateInspectionJobDto.usableArea;
    if (updateInspectionJobDto.projectImageUrl !== undefined)
      inspectionJob.projectImageUrl = updateInspectionJobDto.projectImageUrl;
    if (updateInspectionJobDto.status !== undefined)
      inspectionJob.status = updateInspectionJobDto.status;
    if (updateInspectionJobDto.branchId !== undefined) {
      if (updateInspectionJobDto.branchId) {
        const branch = await this.branchesRepo.findOneBy({
          branchId: updateInspectionJobDto.branchId,
        });
        if (!branch || branch.status !== 'active')
          throw new NotFoundException(
            `ไม่พบบริษัท/สาขา ID ${updateInspectionJobDto.branchId}`,
          );
      }
      inspectionJob.branchId =
        typeof updateInspectionJobDto.branchId === 'number' &&
        Number.isInteger(updateInspectionJobDto.branchId) &&
        updateInspectionJobDto.branchId > 0
          ? updateInspectionJobDto.branchId
          : null;
    }

    return this.inspectionsRepo.save(inspectionJob);
  }

  async getStatusMetadata(
    search?: string,
    type?: string,
    inspectionType?: string,
    branchId?: number,
  ) {
    const selectedBranchId =
      typeof branchId === 'number' && Number.isInteger(branchId) && branchId > 0
        ? branchId
        : undefined;
    const statuses = [
      {
        key: InspectionJobStatus.Draft,
        label: 'แบบร่าง',
        bgClass: 'bg-grey-7',
        textColor: 'white',
      },
      {
        key: InspectionJobStatus.Active,
        label: 'กำลังดำเนินการ',
        bgClass: 'bg-blue-8',
        textColor: 'white',
      },
      {
        key: InspectionJobStatus.Pending,
        label: 'รออนุมัติ',
        bgClass: 'bg-orange-8',
        textColor: 'white',
      },
      {
        key: InspectionJobStatus.Completed,
        label: 'เสร็จสิ้น',
        bgClass: 'bg-green-7',
        textColor: 'white',
      },
      {
        key: InspectionJobStatus.Locked,
        label: 'ล็อค',
        bgClass: 'bg-red-7',
        textColor: 'white',
      },
      {
        key: InspectionJobStatus.Cancelled,
        label: 'ยกเลิก',
        bgClass: 'bg-red-9',
        textColor: 'white',
      },
    ];

    const query = this.inspectionsRepo
      .createQueryBuilder('job')
      .leftJoin('job.customer', 'customer')
      .leftJoin('job.houseType', 'houseType')
      .select('job.status', 'status')
      .addSelect('COUNT(job.jobId)', 'count')
      .groupBy('job.status');

    if (type && type !== 'ทั้งหมด') {
      query.andWhere('houseType.name = :type', { type });
    }

    if (selectedBranchId) {
      query.andWhere('job.branchId = :branchId', {
        branchId: selectedBranchId,
      });
    }

    if (inspectionType && inspectionType !== 'ทั้งหมด') {
      const dbType =
        inspectionType === 'งานก่อสร้าง'
          ? 'CONSTRUCTION_INSPECTION'
          : 'DEFECT_INSPECTION';
      const thaiType =
        inspectionType === 'งานก่อสร้าง' ? 'ตรวจก่อสร้าง' : 'ตรวจ Defect';
      const engType =
        inspectionType === 'งานก่อสร้าง' ? 'Construction' : 'Defect';
      query.andWhere(
        '(job.inspectionType = :dbType OR job.inspectionType = :thaiType OR job.inspectionType = :engType)',
        { dbType, thaiType, engType },
      );
    }

    if (search) {
      query.andWhere(
        '(LOWER(job.projectName) LIKE LOWER(:search) OR LOWER(customer.fullName) LIKE LOWER(:search))',
        { search: `%${search}%` },
      );
    }

    const countsQuery = await query.getRawMany();

    const countMap: Record<string, number> = {};
    for (const row of countsQuery as {
      status: string;
      count: string | number;
    }[]) {
      countMap[row.status] = Number(row.count);
    }

    return statuses.map((status) => ({
      ...status,
      count: countMap[status.key] || 0,
    }));
  }

  async remove(id: number) {
    const inspectionJob = await this.inspectionsRepo.findOneBy({ jobId: id });
    if (!inspectionJob) throw new NotFoundException(`ไม่พบงานตรวจ ID ${id}`);

    if (inspectionJob.status === InspectionJobStatus.Locked) {
      throw new ForbiddenException('Locked jobs cannot be edited');
    }

    return this.inspectionsRepo.softDelete(id);
  }
}
