import {
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service.js';
import type { JwtPayload } from './auth.types.js';
import type { LoginUserDto, RegisterUserDto } from './dto/auth.dto.js';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly saltRounds: number;
  // Compared against when the email is unknown so response time doesn't reveal which emails exist.
  private dummyHash: string;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.saltRounds = config.get<number>('BCRYPT_SALT_ROUNDS', 12);
  }

  async onModuleInit() {
    this.dummyHash = await bcrypt.hash('opsflow-dummy', this.saltRounds);
  }

  async register(dto: RegisterUserDto) {
    const password = await bcrypt.hash(dto.password, this.saltRounds);
    return this.users.create({ name: dto.name, email: dto.email, password });
  }

  async login(dto: LoginUserDto) {
    const found = await this.users.findByEmailWithPassword(dto.email);
    const valid = await bcrypt.compare(
      dto.password,
      found?.password ?? this.dummyHash,
    );
    if (!found || !valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: JwtPayload = {
      sub: found.id,
      email: found.email,
      role: found.role,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: {
        id: found.id,
        name: found.name,
        email: found.email,
        role: found.role,
      },
    };
  }
}
