import { plainToInstance } from 'class-transformer';
import { CreateUserDto } from './create-user.dto';
import { UpdateUserDto } from './update-user.dto';

describe('user DTO email normalization', () => {
  it('stores emails trimmed and lowercased on create', () => {
    const dto = plainToInstance(CreateUserDto, {
      email: '  Somchai@Example.COM ',
    });
    expect(dto.email).toBe('somchai@example.com');
  });

  it('normalizes the email on update too', () => {
    const dto = plainToInstance(UpdateUserDto, { email: 'Admin@Example.com' });
    expect(dto.email).toBe('admin@example.com');
  });

  it('leaves a missing email alone', () => {
    const dto = plainToInstance(UpdateUserDto, { fullName: 'x' });
    expect(dto.email).toBeUndefined();
  });
});
