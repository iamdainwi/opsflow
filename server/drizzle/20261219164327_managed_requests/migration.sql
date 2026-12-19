CREATE TABLE `attachments` (
	`id` varchar(64) PRIMARY KEY,
	`user_id` varchar(256) NOT NULL,
	`ticket_id` varchar(256) NOT NULL,
	`name` varchar(180) NOT NULL,
	`type` varchar(60) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now())
);
--> statement-breakpoint
CREATE TABLE `account_links` (
	`digest` varchar(64) PRIMARY KEY,
	`email` varchar(254) NOT NULL,
	`purpose` enum('invite','reset') NOT NULL,
	`expires` timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(64) PRIMARY KEY,
	`user_id` varchar(256) NOT NULL,
	`message` varchar(256) NOT NULL,
	`ticket_id` varchar(256),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`read_at` timestamp,
	`dedupe` varchar(256),
	CONSTRAINT `dedupe_unique` UNIQUE INDEX(`dedupe`)
);
--> statement-breakpoint
CREATE TABLE `organization` (
	`id` int PRIMARY KEY,
	`name` varchar(100) NOT NULL,
	`timezone` varchar(80) NOT NULL,
	`start_hour` int NOT NULL DEFAULT 9,
	`end_hour` int NOT NULL DEFAULT 17,
	`weekdays` json NOT NULL,
	`logo` text
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`id` varchar(64) PRIMARY KEY,
	`recipient` varchar(254) NOT NULL,
	`subject` varchar(256) NOT NULL,
	`content` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`state` enum('pending','sent','failed') NOT NULL DEFAULT 'pending'
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(64) PRIMARY KEY,
	`user_id` varchar(256) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`expires` timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE `request_templates` (
	`id` int AUTO_INCREMENT PRIMARY KEY,
	`kind` enum('access','equipment','software') NOT NULL,
	`reviewer` varchar(256) NOT NULL,
	`owner` varchar(256) NOT NULL,
	`escalation` varchar(256) NOT NULL,
	`priority` enum('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL,
	`review_hours` int NOT NULL,
	`fulfill_hours` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now())
);
--> statement-breakpoint
ALTER TABLE `tickets` MODIFY COLUMN `status` enum('OPEN','IN_REVIEW','APPROVED','REJECTED','CLOSED','CHANGES_REQUESTED','IN_FULFILLMENT','FULFILLED','CANCELLED') DEFAULT 'OPEN' NOT NULL;--> statement-breakpoint
ALTER TABLE `audit_logs` MODIFY COLUMN `action` enum('TICKET_CREATED','TICKET_ASSIGNED','TICKET_STATUS_CHANGED','TICKET_RESUBMITTED','USER_ROLE_CHANGED','ACCOUNT_CHANGED','POLICY_CHANGED','COMMENT_ADDED','ATTACHMENT_ADDED','ATTACHMENT_REMOVED') NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `suspended` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `mfa` text;--> statement-breakpoint
ALTER TABLE `users` ADD `recovery` json;--> statement-breakpoint
ALTER TABLE `users` ADD `last_otp` bigint;--> statement-breakpoint
ALTER TABLE `ticket_comments` ADD `internal` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tickets` ADD `number` int AUTO_INCREMENT NOT NULL, ADD UNIQUE INDEX `number_unique` (`number`);--> statement-breakpoint
ALTER TABLE `tickets` ADD `version` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `tickets` ADD `policy` json;--> statement-breakpoint
ALTER TABLE `tickets` ADD `answers` json;--> statement-breakpoint
ALTER TABLE `tickets` ADD `due_at` timestamp;--> statement-breakpoint
ALTER TABLE `tickets` ADD `paused_at` timestamp;--> statement-breakpoint
ALTER TABLE `tickets` ADD `decided_at` timestamp;--> statement-breakpoint
ALTER TABLE `tickets` ADD `fulfilled_at` timestamp;--> statement-breakpoint
ALTER TABLE `tickets` ADD `review_late` boolean;--> statement-breakpoint
ALTER TABLE `tickets` ADD `fulfill_late` boolean;--> statement-breakpoint

CREATE INDEX `attachment_ticket` ON `attachments` (`ticket_id`);--> statement-breakpoint
CREATE INDEX `account_email` ON `account_links` (`email`);--> statement-breakpoint
CREATE INDEX `notification_user` ON `notifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `outbox_state` ON `outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `tickets_due` ON `tickets` (`due_at`);--> statement-breakpoint
ALTER TABLE `attachments` ADD CONSTRAINT `attachments_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`);--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`);--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`);--> statement-breakpoint
ALTER TABLE `request_templates` ADD CONSTRAINT `request_templates_reviewer_users_id_fkey` FOREIGN KEY (`reviewer`) REFERENCES `users`(`id`);--> statement-breakpoint
ALTER TABLE `request_templates` ADD CONSTRAINT `request_templates_owner_users_id_fkey` FOREIGN KEY (`owner`) REFERENCES `users`(`id`);--> statement-breakpoint
ALTER TABLE `request_templates` ADD CONSTRAINT `request_templates_escalation_users_id_fkey` FOREIGN KEY (`escalation`) REFERENCES `users`(`id`);