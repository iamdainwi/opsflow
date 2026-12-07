import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
} from '../../database/index.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateTicketDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  @Transform(trim)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  @Transform(trim)
  description: string;

  @ApiProperty({ enum: TICKET_CATEGORIES })
  @IsIn(TICKET_CATEGORIES)
  category: TicketCategory;

  @ApiPropertyOptional({ enum: TICKET_PRIORITIES })
  @ApiProperty({ enum: TICKET_PRIORITIES })
  @IsIn(TICKET_PRIORITIES)
  @IsOptional()
  priority?: TicketPriority;
}

export class ResubmitTicketDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  @IsOptional()
  @Transform(trim)
  title?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  @IsOptional()
  @Transform(trim)
  description?: string;

  @ApiPropertyOptional({ enum: TICKET_CATEGORIES })
  @ApiProperty({ enum: TICKET_CATEGORIES })
  @IsIn(TICKET_CATEGORIES)
  @IsOptional()
  category?: TicketCategory;

  @ApiPropertyOptional({ enum: TICKET_PRIORITIES })
  @ApiProperty({ enum: TICKET_PRIORITIES })
  @IsIn(TICKET_PRIORITIES)
  @IsOptional()
  priority?: TicketPriority;
}

export class ListTicketsQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit: number = 20;

  @ApiPropertyOptional({ enum: TICKET_STATUSES })
  @ApiProperty({ enum: TICKET_STATUSES })
  @IsIn(TICKET_STATUSES)
  @IsOptional()
  status?: TicketStatus;

  @ApiPropertyOptional({ enum: TICKET_PRIORITIES })
  @ApiProperty({ enum: TICKET_PRIORITIES })
  @IsIn(TICKET_PRIORITIES)
  @IsOptional()
  priority?: TicketPriority;

  @ApiPropertyOptional({ enum: TICKET_CATEGORIES })
  @ApiProperty({ enum: TICKET_CATEGORIES })
  @IsIn(TICKET_CATEGORIES)
  @IsOptional()
  category?: TicketCategory;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  assigneeId?: string;
}

export class UpdateStatusDto {
  @ApiProperty({ enum: TICKET_STATUSES })
  @IsIn(TICKET_STATUSES)
  status: TicketStatus;
}

export class AssignTicketDto {
  @IsString()
  @IsNotEmpty()
  assigneeId: string;
}

export class CreateCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  @Transform(trim)
  body: string;
}
