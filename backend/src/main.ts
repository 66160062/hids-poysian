import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { TypeOrmExceptionFilter } from './common/filters/typeorm-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = new DocumentBuilder()
    .setTitle('HIDS example')
    .setDescription('The HIDS API description')
    .setVersion('1.0')
    .addTag('hids')
    .addBearerAuth()
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, documentFactory);

  // Browsers ask again before every request with a token, unless they may remember the answer.
  app.enableCors({ maxAge: 24 * 60 * 60 });

  if (process.env.STORAGE_DRIVER === 'local') {
    app.useStaticAssets(join(process.cwd(), 'uploads'), {
      prefix: '/uploads/',
    });
  }

  // whitelist: ตัด field ที่ไม่ได้ประกาศใน DTO ทิ้ง กัน mass assignment (เช่นส่ง role/branchId แอบเข้ามา)
  // ยังไม่เปิด forbidNonWhitelisted เพราะ frontend บางหน้าส่ง field เกินมา (เช่น roundId ใน POST /assignments)
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  // แปล error จาก TypeORM/Postgres (หาไม่เจอ, id ผิดรูป, ข้อมูลซ้ำ, ติด FK) เป็น 4xx ที่ถูกต้องแทน 500
  app.useGlobalFilters(new TypeOrmExceptionFilter());

  // SIGTERM runs the shutdown hooks, so a deploy does not cut off renders and customer emails.
  app.enableShutdownHooks();

  await app.listen(process.env.PORT || 3000);
  Logger.log(
    `Release ${process.env.RENDER_GIT_COMMIT || 'local'} is running`,
    'Bootstrap',
  );
}
void bootstrap();
