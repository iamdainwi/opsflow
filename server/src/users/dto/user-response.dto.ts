import { ApiProperty } from '@nestjs/swagger';
import { ROLES, type Role } from '../../database/index.js';

export class PublicUserDto {
  id: string;
  name: string;
  email: string;
  @ApiProperty({ enum: ROLES })
  role: Role;
}
