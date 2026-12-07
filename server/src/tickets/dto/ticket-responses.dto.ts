import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AUDIT_ACTIONS,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type AuditAction,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
} from '../../database/index.js';

export class TicketDto {
  id: string;
  title: string;
  @ApiPropertyOptional({ nullable: true, type: String })
  description: string | null;
  @ApiProperty({ enum: TICKET_CATEGORIES })
  category: TicketCategory;
  @ApiProperty({ enum: TICKET_PRIORITIES })
  priority: TicketPriority;
  @ApiProperty({ enum: TICKET_STATUSES })
  status: TicketStatus;
  createdBy: string;
  @ApiProperty({ nullable: true, type: String })
  assigneeId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PageMetaDto {
  page: number;
  limit: number;
  total: number;
}

export class TicketListDto {
  @ApiProperty({ type: [TicketDto] })
  data: TicketDto[];
  meta: PageMetaDto;
}

export class AuditEntryDto {
  id: string;
  @ApiProperty({ enum: AUDIT_ACTIONS })
  action: AuditAction;
  actorId: string;
  actorName: string;
  @ApiProperty({ nullable: true, type: 'object', additionalProperties: true })
  previousState: Record<string, unknown> | null;
  @ApiProperty({ nullable: true, type: 'object', additionalProperties: true })
  newState: Record<string, unknown> | null;
  createdAt: Date;
}

export class CommentDto {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Date;
}

export class CreatedCommentDto {
  id: string;
  ticketId: string;
  authorId: string;
  body: string;
}

export class TicketStatsDto {
  total: number;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    example: { OPEN: 4, IN_REVIEW: 1, APPROVED: 2, REJECTED: 0, CLOSED: 3 },
  })
  byStatus: Record<TicketStatus, number>;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    example: { LOW: 1, MEDIUM: 5, HIGH: 3, CRITICAL: 1 },
  })
  byPriority: Record<TicketPriority, number>;
  @ApiProperty({ nullable: true, type: Number })
  avgResolutionSeconds: number | null;
  generatedAt: string;
}
