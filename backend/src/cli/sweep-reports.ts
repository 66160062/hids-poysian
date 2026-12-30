/*
 * Renders reports that are older than their data, then exits. Run it from a scheduler and set
 * DISABLE_REPORT_SWEEP=true on the web instances, so that adding instances does not repeat the work.
 * Those instances then do not resume reports that a restart interrupted. This command does.
 *
 *   npm run reports:sweep
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { ReportsService } from '../reports/reports.service';

const main = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    await app.get(ReportsService).sweepStaleRounds();
  } finally {
    await app.close();
  }
};

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
