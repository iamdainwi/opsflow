import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { STAFF_ROLES } from '../common/roles.js';
import {
  AssignTicketDto,
  PolicyDto,
  CreateCommentDto,
  CreateTicketDto,
  ListTicketsQueryDto,
  ResubmitTicketDto,
  UpdateStatusDto,
} from './dto/tickets.dto.js';
import {
  AuditEntryDto,
  CommentDto,
  CreatedCommentDto,
  TicketDto,
  TicketListDto,
  TicketStatsDto,
} from './dto/ticket-responses.dto.js';
import { TicketStatsService } from './ticket-stats.service.js';
import { TicketsService } from './tickets.service.js';

@ApiTags('tickets')
@ApiBearerAuth()
@Controller('tickets')
export class TicketsController {
  constructor(
    private readonly tickets: TicketsService,
    private readonly stats: TicketStatsService,
  ) {}

  @ApiOperation({ summary: 'Create a ticket (status OPEN)' })
  @ApiCreatedResponse({ type: TicketDto })
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketDto) {
    return this.tickets.submit(user, dto);
  }

  @ApiOperation({ summary: 'List tickets; employees only see their own' })
  @ApiOkResponse({ type: TicketListDto })
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListTicketsQueryDto) {
    return this.tickets.list(user, query);
  }

  @ApiOperation({
    summary: 'Dashboard metrics (Redis cache-aside, 120 s TTL); manager/admin',
  })
  @ApiOkResponse({ type: TicketStatsDto })
  @Get('stats')
  @Roles(...STAFF_ROLES)
  getStats() {
    return this.stats.getStats();
  }

  @Get('catalog') catalog() {
    return this.tickets.catalog();
  }
  @Roles('admin') @Post('catalog') configure(
    @CurrentUser() user: AuthUser,
    @Body() dto: PolicyDto,
  ) {
    return this.tickets.configure(user, dto);
  }
  @Roles(...STAFF_ROLES) @Get('report') report(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.tickets.report(from, to);
  }
  @ApiOkResponse({ type: TicketDto })
  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tickets.findAccessible(user, id);
  }

  @ApiOperation({ summary: 'Transition status (manager/admin)' })
  @ApiOkResponse({ type: TicketDto })
  @Patch(':id/status')
  changeStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.tickets.changeStatus(user, id, dto.status, dto);
  }

  @ApiOperation({
    summary: 'Assign to a manager/admin while OPEN or IN_REVIEW',
  })
  @ApiOkResponse({ type: TicketDto })
  @Patch(':id/assign')
  @Roles(...STAFF_ROLES)
  assign(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AssignTicketDto,
  ) {
    return this.tickets.assign(user, id, dto.assigneeId, dto);
  }

  @ApiOperation({
    summary: 'Creator re-opens a REJECTED ticket with updated details',
  })
  @ApiOkResponse({ type: TicketDto })
  @Patch(':id/resubmit')
  resubmit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ResubmitTicketDto,
  ) {
    return this.tickets.resubmit(user, id, dto);
  }

  @ApiOperation({ summary: 'Chronological audit timeline' })
  @ApiOkResponse({ type: [AuditEntryDto] })
  @Get(':id/audit')
  audit(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tickets.getAuditTrail(user, id);
  }

  @ApiOkResponse({ type: [CommentDto] })
  @Get(':id/comments')
  listComments(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tickets.listComments(user, id);
  }

  @ApiCreatedResponse({ type: CreatedCommentDto })
  @Post(':id/comments')
  addComment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
  ) {
    return this.tickets.addComment(user, id, dto);
  }
}
