ALTER TABLE `ticket_comments` MODIFY COLUMN `created_at` timestamp(3) DEFAULT (CURRENT_TIMESTAMP(3)) NOT NULL;--> statement-breakpoint
ALTER TABLE `audit_logs` MODIFY COLUMN `created_at` timestamp(3) DEFAULT (CURRENT_TIMESTAMP(3)) NOT NULL;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD `seq` bigint unsigned AUTO_INCREMENT UNIQUE;
