/*
 * Creates the first super admin. The API has no public sign-up, so an empty database needs this once.
 *
 *   ADMIN_PASSWORD=... npm run admin:create -- --email=admin@example.com --name="Admin Name"
 *
 * Reads the same DB_* variables as the server. Running it again for the same email changes nothing.
 */
import { parseArgs } from 'node:util';
import * as bcrypt from 'bcrypt';
import { AppDataSource } from '../database/data-source';
import { User } from '../users/entities/user.entity';

const USAGE =
  'Usage: ADMIN_PASSWORD=... npm run admin:create -- --email=<email> --name=<full name> [--phone=<number>]';

const main = async (): Promise<void> => {
  const { email, name, phone } = parseArgs({
    options: {
      email: { type: 'string' },
      name: { type: 'string' },
      phone: { type: 'string', default: '-' },
    },
  }).values;
  // The password is not an argument because arguments show up in the shell history and process list.
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !name || !password) throw new Error(USAGE);

  await AppDataSource.initialize();
  try {
    const users = AppDataSource.getRepository(User);
    if (await users.existsBy({ email })) {
      console.log('A user with this email already exists. Nothing changed.');
      return;
    }
    await users.insert({
      email,
      fullName: name,
      phoneNumber: phone,
      password: await bcrypt.hash(password, 10),
      role: 'super_admin',
    });
    console.log('Created the super admin.');
  } finally {
    await AppDataSource.destroy();
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
