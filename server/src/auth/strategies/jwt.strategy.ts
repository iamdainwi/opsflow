import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service.js';
import type { AuthUser, JwtPayload } from '../auth.types.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Role is re-read from the DB so demotions take effect before the token expires.
  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.users.fromSession(payload.sub, payload.sid);
    if (!user) throw new UnauthorizedException();
    return {
      sid: payload.sid,
      id: user.id,
      email: user.email,
      role: user.role,
    };
  }
}
