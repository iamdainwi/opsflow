CREATE TABLE `ticket_comments` (
	`id` varchar(256) PRIMARY KEY,
	`ticket_id` varchar(256) NOT NULL,
	`author_id` varchar(256) NOT NULL,
	`body` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now())
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` varchar(256) PRIMARY KEY,
	`ticket_id` varchar(256),
	`actor_id` varchar(256) NOT NULL,
	`action` enum('TICKET_CREATED','TICKET_ASSIGNED','TICKET_STATUS_CHANGED','TICKET_RESUBMITTED','USER_ROLE_CHANGED') NOT NULL,
	`previous_state` json,
	`new_state` json,
	`created_at` timestamp NOT NULL DEFAULT (now())
);
--> statement-breakpoint
CREATE INDEX `ticket_comments_ticket_id_idx` ON `ticket_comments` (`ticket_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_ticket_id_idx` ON `audit_logs` (`ticket_id`);--> statement-breakpoint
ALTER TABLE `ticket_comments` ADD CONSTRAINT `ticket_comments_ticket_id_tickets_id_fkey` FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`);--> statement-breakpoint
ALTER TABLE `ticket_comments` ADD CONSTRAINT `ticket_comments_author_id_users_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`);--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_ticket_id_tickets_id_fkey` FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`);--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_id_users_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`);