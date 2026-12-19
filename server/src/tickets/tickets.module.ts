import { FilesController } from './files.controller.js';
import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { UsersModule } from '../users/users.module.js';
import { TicketsController } from './tickets.controller.js';
import { TicketStatsService } from './ticket-stats.service.js';
import { TicketsService } from './tickets.service.js';

@Module({
  imports: [AuditModule, UsersModule],
  controllers: [TicketsController, FilesController],
  providers: [TicketsService, TicketStatsService],
  exports: [TicketsService],
})
export class TicketsModule {}
