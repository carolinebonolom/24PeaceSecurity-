CREATE TABLE `workforce_attendance` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int NOT NULL,
	`shift_id` int NOT NULL,
	`site_id` int NOT NULL,
	`clocked_in_at` timestamp NOT NULL,
	`clock_in_latitude` decimal(10,7) NOT NULL,
	`clock_in_longitude` decimal(10,7) NOT NULL,
	`clock_in_accuracy_meters` decimal(8,2) NOT NULL,
	`clock_in_outside_geofence` boolean NOT NULL DEFAULT false,
	`clock_in_reason` varchar(500),
	`clocked_out_at` timestamp,
	`clock_out_latitude` decimal(10,7),
	`clock_out_longitude` decimal(10,7),
	`clock_out_accuracy_meters` decimal(8,2),
	`clock_out_reason` varchar(500),
	`clock_out_outside_geofence` boolean NOT NULL DEFAULT false,
	`review_required` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workforce_attendance_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workforce_login_failures` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email_hash` varchar(64) NOT NULL,
	`ip_hash` varchar(64) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workforce_login_failures_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workforce_one_time_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`purpose` enum('invite','password_reset') NOT NULL,
	`expires_at` timestamp NOT NULL,
	`consumed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workforce_one_time_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `workforce_one_time_tokens_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `workforce_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`revoked_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workforce_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `workforce_sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `workforce_shift_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int NOT NULL,
	`shift_id` int NOT NULL,
	`kind` enum('open_shift_pickup','decline','swap','leave') NOT NULL,
	`note` varchar(1000),
	`status` enum('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
	`reviewed_by_staff_id` int,
	`reviewed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workforce_shift_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workforce_shifts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int,
	`site_id` int NOT NULL,
	`position` varchar(160) NOT NULL,
	`starts_at` timestamp NOT NULL,
	`ends_at` timestamp NOT NULL,
	`break_minutes` int NOT NULL DEFAULT 0,
	`status` enum('assigned','open','completed','cancelled') NOT NULL DEFAULT 'open',
	`confirmation_status` enum('not_required','pending','confirmed','declined') NOT NULL DEFAULT 'pending',
	`required_licence` varchar(120),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workforce_shifts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workforce_sites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`address` varchar(500) NOT NULL,
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`geofence_radius_meters` int NOT NULL DEFAULT 150,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workforce_sites_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workforce_staff` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(320) NOT NULL,
	`display_name` varchar(160) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`role` enum('employee','admin') NOT NULL DEFAULT 'employee',
	`active` boolean NOT NULL DEFAULT true,
	`must_change_password` boolean NOT NULL DEFAULT true,
	`failed_login_count` int NOT NULL DEFAULT 0,
	`locked_until` timestamp,
	`last_signed_in` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workforce_staff_id` PRIMARY KEY(`id`),
	CONSTRAINT `workforce_staff_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE INDEX `workforce_attendance_staff_clockin_idx` ON `workforce_attendance` (`staff_id`,`clocked_in_at`);--> statement-breakpoint
CREATE INDEX `workforce_attendance_shift_idx` ON `workforce_attendance` (`shift_id`);--> statement-breakpoint
CREATE INDEX `workforce_attendance_open_idx` ON `workforce_attendance` (`staff_id`,`clocked_out_at`);--> statement-breakpoint
CREATE INDEX `workforce_failures_email_time_idx` ON `workforce_login_failures` (`email_hash`,`created_at`);--> statement-breakpoint
CREATE INDEX `workforce_failures_ip_time_idx` ON `workforce_login_failures` (`ip_hash`,`created_at`);--> statement-breakpoint
CREATE INDEX `workforce_one_time_staff_purpose_idx` ON `workforce_one_time_tokens` (`staff_id`,`purpose`);--> statement-breakpoint
CREATE INDEX `workforce_sessions_staff_expiry_idx` ON `workforce_sessions` (`staff_id`,`expires_at`);--> statement-breakpoint
CREATE INDEX `workforce_shift_requests_staff_idx` ON `workforce_shift_requests` (`staff_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `workforce_shift_requests_shift_idx` ON `workforce_shift_requests` (`shift_id`,`status`);--> statement-breakpoint
CREATE INDEX `workforce_shifts_staff_start_idx` ON `workforce_shifts` (`staff_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `workforce_shifts_site_start_idx` ON `workforce_shifts` (`site_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `workforce_shifts_status_start_idx` ON `workforce_shifts` (`status`,`starts_at`);--> statement-breakpoint
CREATE INDEX `workforce_sites_active_idx` ON `workforce_sites` (`active`);--> statement-breakpoint
CREATE INDEX `workforce_staff_active_role_idx` ON `workforce_staff` (`active`,`role`);