import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { PublicUserDto } from './dto/user-response.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @ApiOkResponse({ type: PublicUserDto })
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.usersService.getById(user.id);
  }

  @ApiOkResponse({ type: [PublicUserDto] })
  @Get()
  @Roles('manager', 'admin')
  findAll() {
    return this.usersService.findAll();
  }

  @ApiOkResponse({ type: PublicUserDto })
  @Get(':id')
  @Roles('manager', 'admin')
  findOne(@Param('id') id: string) {
    return this.usersService.getById(id);
  }

  @ApiOperation({ summary: 'Change a user role (admin only, audited)' })
  @ApiOkResponse({ type: PublicUserDto })
  @Patch(':id/role')
  @Roles('admin')
  updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() actor: AuthUser,
  ) {
    if (id === actor.id) {
      throw new BadRequestException('You cannot change your own role');
    }
    return this.usersService.updateRole(actor.id, id, dto.role);
  }
}
