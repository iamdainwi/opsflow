import {
  ForbiddenException,
  Body,
  Controller,
  HttpCode,
  Post,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PublicUserDto } from '../users/dto/user-response.dto.js';
import { Public } from '../common/decorators/public.decorator.js';
import { AuthService } from './auth.service.js';
import {
  LoginResponseDto,
  LoginUserDto,
  RegisterUserDto,
} from './dto/auth.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @ApiCreatedResponse({ type: PublicUserDto })
  @Post('register')
  register(@Body() dto: RegisterUserDto) {
    if (process.env.ALLOW_REGISTRATION !== 'true')
      throw new ForbiddenException('Ask your administrator for an invitation');
    return this.authService.register(dto);
  }

  @Public()
  @ApiOperation({ summary: 'Rate limited: 10 requests/minute per IP' })
  @ApiOkResponse({ type: LoginResponseDto })
  @Throttle({
    default: { ttl: 60_000, limit: () => Number(process.env.RATE_LIMIT_LOGIN) },
  })
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginUserDto) {
    return this.authService.login(dto);
  }
}
