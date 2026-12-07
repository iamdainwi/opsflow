CREATE TABLE `users` (
	`id` varchar(256) PRIMARY KEY,
	`name` varchar(256) NOT NULL,
	`email` varchar(256) NOT NULL,
	`password` varchar(256) NOT NULL,
	`roles` enum('employee','manager','admin') NOT NULL DEFAULT 'employee',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_unique` UNIQUE INDEX(`email`)
);
--> statement-breakpoint
CREATE TABLE `tickets` (
	`id` varchar(256) PRIMARY KEY,
	`title` varchar(256) NOT NULL,
	`description` text,
	`category` enum('IT_ACCESS','INFRASTRUCTURE','PROCUREMENT') NOT NULL DEFAULT 'IT_ACCESS',
	`priority` enum('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM',
	`status` enum('OPEN','IN_REVIEW','APPROVED','REJECTED','CLOSED') NOT NULL DEFAULT 'OPEN',
	`created_by` varchar(256) NOT NULL,
	`assignee_id` varchar(256),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `tickets_status_created_at_idx` ON `tickets` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `tickets_created_by_idx` ON `tickets` (`created_by`);--> statement-breakpoint
CREATE INDEX `tickets_assignee_id_idx` ON `tickets` (`assignee_id`);--> statement-breakpoint
ALTER TABLE `tickets` ADD CONSTRAINT `tickets_created_by_users_id_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`);--> statement-breakpoint
ALTER TABLE `tickets` ADD CONSTRAINT `tickets_assignee_id_users_id_fkey` FOREIGN KEY (`assignee_id`) REFERENCES `users`(`id`);