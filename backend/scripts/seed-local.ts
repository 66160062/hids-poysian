import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from '../src/database/typeorm.config';
import { Branch } from '../src/branches/entities/branch.entity';
import { User } from '../src/users/entities/user.entity';
import { Room } from '../src/rooms/entities/room.entity';
import { Floor } from '../src/floor/entities/floor.entity';
import { HouseType } from '../src/house-types/entities/house-type.entity';
import { DefectCategory } from '../src/defect-categories/entities/defect-category.entity';
import { DefectSubCategory } from '../src/defect-sub-categories/entities/defect-sub-category.entity';
import { Customer } from '../src/customers/entities/customer.entity';
import { Address } from '../src/addresses/entities/address.entity';
import { InspectionJob } from '../src/inspection-jobs/entities/inspection-job.entity';
import { InspectionRound } from '../src/inspection-rounds/entities/inspection-round.entity';
import { Defect, DefectStatus } from '../src/defects/entities/defect.entity';

async function main() {
  const host = (process.env.DB_HOST ?? '').trim().toLowerCase();
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(
      `Refusing to seed non-local database (DB_HOST="${host}"). Point backend/.env to localhost first.`,
    );
  }

  const options = buildTypeOrmOptions((k) => process.env[k]);
  const ds = new DataSource({
    ...options,
    synchronize: true,
    migrationsRun: false,
  });
  await ds.initialize();

  try {
    const userRepo = ds.getRepository(User);
    const existingAdmin = await userRepo.findOne({
      where: { email: 'admin@local.test' },
    });
    if (existingAdmin) {
      console.log(
        'Local DB already seeded (admin@local.test exists). Skipping.',
      );
      return;
    }

    const branchRepo = ds.getRepository(Branch);
    const branches = await branchRepo.save([
      branchRepo.create({
        branchName: 'สาขากรุงเทพ (Local)',
        phoneNumber: '0811111111',
        mailAddress: 'bkk@local.test',
        status: 'active',
      }),
      branchRepo.create({
        branchName: 'สาขาชลบุรี (Local)',
        phoneNumber: '0822222222',
        mailAddress: 'chonburi@local.test',
        status: 'active',
      }),
    ]);

    const passwordHash = await bcrypt.hash('password123', 10);
    const users = await userRepo.save([
      userRepo.create({
        fullName: 'Super Admin Local',
        phoneNumber: '0800000001',
        email: 'admin@local.test',
        password: passwordHash,
        role: 'super_admin',
        branchId: branches[0].branchId,
      }),
      userRepo.create({
        fullName: 'Branch Admin Local',
        phoneNumber: '0800000002',
        email: 'branch-admin@local.test',
        password: passwordHash,
        role: 'admin',
        branchId: branches[0].branchId,
      }),
      userRepo.create({
        fullName: 'Inspector Local',
        phoneNumber: '0800000003',
        email: 'inspector@local.test',
        password: passwordHash,
        role: 'inspector',
        branchId: branches[0].branchId,
      }),
    ]);
    const adminUser = users[0];
    const inspectorUser = users[2];

    const roomRepo = ds.getRepository(Room);
    const rooms = await roomRepo.save(
      [
        ['ห้องรับแขก', 'Living Room'],
        ['ห้องครัว', 'Kitchen'],
        ['ห้องนอน 1', 'Bedroom 1'],
        ['ห้องน้ำ 1', 'Bathroom 1'],
        ['โรงจอดรถ', 'Garage'],
        ['ภายนอกอาคาร', 'Exterior'],
      ].map(([roomName, roomNameEn]) =>
        roomRepo.create({ roomName, roomNameEn }),
      ),
    );

    const floorRepo = ds.getRepository(Floor);
    const floors = await floorRepo.save(
      [
        ['ชั้น 1', 'Floor 1', 1],
        ['ชั้น 2', 'Floor 2', 2],
        ['ดาดฟ้า', 'Rooftop', 3],
      ].map(([label, labelEn, floorOrder]) =>
        floorRepo.create({
          label: String(label),
          labelEn: String(labelEn),
          floorOrder: Number(floorOrder),
        }),
      ),
    );

    const houseTypeRepo = ds.getRepository(HouseType);
    const houseTypes = await houseTypeRepo.save([
      houseTypeRepo.create({
        name: 'บ้านเดี่ยว 2 ชั้น',
        nameEn: '2-Storey Detached House',
        planLayout: 'FLOORS',
      }),
      houseTypeRepo.create({
        name: 'ทาวน์โฮม',
        nameEn: 'Townhome',
        planLayout: 'FLOORS',
      }),
      houseTypeRepo.create({
        name: 'คอนโดมิเนียม',
        nameEn: 'Condominium',
        planLayout: 'UNIT',
      }),
    ]);

    const catRepo = ds.getRepository(DefectCategory);
    const subCatRepo = ds.getRepository(DefectSubCategory);
    const catDefs: Array<[string, string, string[]]> = [
      [
        'งานสีและผนัง',
        'Paint & Wall',
        ['สีลอกล่อน', 'ผนังแตกร้าว', 'เก็บสีไม่เรียบร้อย'],
      ],
      [
        'งานพื้นและกระเบื้อง',
        'Floor & Tiles',
        ['กระเบื้องโปร่ง', 'ยาแนวไม่เต็ม', 'พื้นเป็นรอย'],
      ],
      [
        'งานระบบไฟฟ้า',
        'Electrical',
        ['ปลั๊กไม่มีไฟ', 'สวิตช์หลวม', 'ไฟไม่ติด'],
      ],
      [
        'งานระบบประปา',
        'Plumbing',
        ['น้ำรั่วซึม', 'ระบายน้ำช้า', 'ก๊อกน้ำหลวม'],
      ],
    ];
    const allSubCats: DefectSubCategory[] = [];
    for (const [name, nameEn, subs] of catDefs) {
      const cat = await catRepo.save(catRepo.create({ name, nameEn }));
      const savedSubs = await subCatRepo.save(
        subs.map((s) =>
          subCatRepo.create({ name: s, nameEn: s, category: cat }),
        ),
      );
      allSubCats.push(...savedSubs);
    }

    const customerRepo = ds.getRepository(Customer);
    const addressRepo = ds.getRepository(Address);
    const jobRepo = ds.getRepository(InspectionJob);
    const roundRepo = ds.getRepository(InspectionRound);
    const defectRepo = ds.getRepository(Defect);

    const severities = ['low', 'medium', 'high'];
    const statuses = [
      DefectStatus.PENDING_REPAIR,
      DefectStatus.REPAIRED,
      DefectStatus.VERIFIED,
    ];

    let totalDefects = 0;
    for (let j = 1; j <= 10; j++) {
      const customer = await customerRepo.save(
        customerRepo.create({
          fullName: `ลูกค้าตัวอย่าง ${j}`,
          phoneNumber: `08900000${String(j).padStart(2, '0')}`,
          email: `customer${j}@local.test`,
          lineId: `cust_line_${j}`,
        }),
      );
      const address = await addressRepo.save(
        addressRepo.create({
          houseNumber: `${100 + j}/1`,
          subDistrict: 'แสนสุข',
          district: 'เมืองชลบุรี',
          province: 'ชลบุรี',
          postalCode: '20130',
        }),
      );
      const isConstruction = j > 8;
      const job = await jobRepo.save(
        jobRepo.create({
          inspectionType: isConstruction ? 'construction' : 'inspection',
          projectName: isConstruction
            ? `โครงการก่อสร้าง Local ${j}`
            : `หมู่บ้านตัวอย่าง Local ${j}`,
          projectNameEn: isConstruction
            ? `Local Construction Project ${j}`
            : `Local Sample Village ${j}`,
          locationCoordinate: '13.2850,100.9250',
          usableArea: 150 + j * 15,
          status: j % 4 === 0 ? 'Completed' : 'Active',
          branchId: branches[j % 2].branchId,
          branch: branches[j % 2],
          customer,
          address,
          houseType: houseTypes[j % houseTypes.length],
          createdBy: adminUser,
          customerShareCode: `LOCAL${String(j).padStart(4, '0')}`,
        }),
      );

      for (let r = 1; r <= 2; r++) {
        const round = await roundRepo.save(
          roundRepo.create({
            roundNumber: r,
            scheduledDate: new Date(Date.now() - (10 - j) * 86400000),
            status: r === 1 ? 'APPROVED' : 'IN_PROGRESS',
            job,
          }),
        );

        if (!isConstruction) {
          const defectsToSave: Defect[] = [];
          const count = j === 1 && r === 2 ? 40 : 8;
          for (let d = 1; d <= count; d++) {
            defectsToSave.push(
              defectRepo.create({
                description: `ตำหนิจุดที่ ${d} ในโครงการ ${j} รอบ ${r}`,
                severity: severities[d % severities.length],
                status: statuses[d % statuses.length],
                round,
                room: rooms[d % rooms.length],
                floor: floors[d % floors.length],
                subCategories: [allSubCats[d % allSubCats.length]],
                inspector: inspectorUser,
              }),
            );
          }
          await defectRepo.save(defectsToSave);
          totalDefects += defectsToSave.length;
        }
      }
    }

    console.log(
      `Seeded local DB successfully: 2 branches, 3 users, 10 jobs, 20 rounds, ${totalDefects} defects.`,
    );
    console.log('Login credentials (all passwords: password123):');
    console.log('  - admin@local.test (super_admin)');
    console.log('  - branch-admin@local.test (admin)');
    console.log('  - inspector@local.test (inspector)');
  } finally {
    await ds.destroy();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
