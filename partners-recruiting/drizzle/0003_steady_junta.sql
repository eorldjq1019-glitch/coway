CREATE TABLE `app_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`targetRole` enum('agent','manager','admin') NOT NULL,
	`type` varchar(48) NOT NULL,
	`title` varchar(160) NOT NULL,
	`body` text,
	`actionUrl` varchar(300),
	`isRead` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `app_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`slug` varchar(80) NOT NULL,
	`headline` varchar(180) NOT NULL,
	`subheadline` text,
	`referralCode` varchar(32),
	`utmCampaign` varchar(120),
	`spendKrw` int NOT NULL DEFAULT 0,
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `campaigns_id` PRIMARY KEY(`id`),
	CONSTRAINT `campaigns_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `consultation_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`actorUserId` int,
	`eventType` varchar(48) NOT NULL,
	`detail` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consultation_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `consultation_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`authorUserId` int NOT NULL,
	`body` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consultation_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `content_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`contentType` enum('education','resource','notice','event','region','product','comparison') NOT NULL,
	`locale` varchar(8) NOT NULL DEFAULT 'ko',
	`title` varchar(160) NOT NULL,
	`summary` text,
	`body` text,
	`tags` text,
	`region` varchar(80),
	`resourceUrl` varchar(500),
	`eventStartsAt` timestamp,
	`eventEndsAt` timestamp,
	`published` boolean NOT NULL DEFAULT false,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `content_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lead_surveys` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`accessToken` varchar(64) NOT NULL,
	`score` int,
	`feedback` text,
	`submittedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lead_surveys_id` PRIMARY KEY(`id`),
	CONSTRAINT `lead_surveys_accessToken_unique` UNIQUE(`accessToken`)
);
--> statement-breakpoint
CREATE TABLE `message_jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`templateKey` varchar(48) NOT NULL,
	`channel` enum('sms','kakao') NOT NULL,
	`recipient` varchar(32) NOT NULL,
	`body` text NOT NULL,
	`scheduledAt` timestamp,
	`status` enum('draft','scheduled','ready','sent','failed','cancelled') NOT NULL DEFAULT 'draft',
	`attemptCount` int NOT NULL DEFAULT 0,
	`lastError` text,
	`sentAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `message_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `message_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`templateKey` varchar(48) NOT NULL,
	`name` varchar(100) NOT NULL,
	`channel` enum('sms','kakao') NOT NULL DEFAULT 'sms',
	`body` text NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `message_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `message_templates_templateKey_unique` UNIQUE(`templateKey`)
);
--> statement-breakpoint
CREATE TABLE `onboarding_progress` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`taskKey` varchar(48) NOT NULL,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `onboarding_progress_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','agent','manager','admin') NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `consultations` ADD `customerToken` varchar(64);--> statement-breakpoint
ALTER TABLE `consultations` ADD `priority` enum('low','normal','high','urgent') DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE `consultations` ADD `resultType` varchar(40);--> statement-breakpoint
ALTER TABLE `consultations` ADD `preferredDays` text;--> statement-breakpoint
ALTER TABLE `consultations` ADD `assignedToUserId` int;--> statement-breakpoint
ALTER TABLE `consultations` ADD `lastContactedAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultations` ADD `nextFollowUpAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultations` ADD `noResponseCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `consultations` ADD CONSTRAINT `consultations_customerToken_unique` UNIQUE(`customerToken`);--> statement-breakpoint
CREATE INDEX `app_notifications_role_idx` ON `app_notifications` (`targetRole`);--> statement-breakpoint
CREATE INDEX `app_notifications_read_idx` ON `app_notifications` (`isRead`);--> statement-breakpoint
CREATE INDEX `campaigns_referral_idx` ON `campaigns` (`referralCode`);--> statement-breakpoint
CREATE INDEX `consultation_events_lead_idx` ON `consultation_events` (`consultationId`);--> statement-breakpoint
CREATE INDEX `consultation_events_created_idx` ON `consultation_events` (`createdAt`);--> statement-breakpoint
CREATE INDEX `consultation_notes_lead_idx` ON `consultation_notes` (`consultationId`);--> statement-breakpoint
CREATE INDEX `content_items_type_idx` ON `content_items` (`contentType`);--> statement-breakpoint
CREATE INDEX `content_items_locale_idx` ON `content_items` (`locale`);--> statement-breakpoint
CREATE INDEX `lead_surveys_lead_idx` ON `lead_surveys` (`consultationId`);--> statement-breakpoint
CREATE INDEX `message_jobs_lead_idx` ON `message_jobs` (`consultationId`);--> statement-breakpoint
CREATE INDEX `message_jobs_status_idx` ON `message_jobs` (`status`);--> statement-breakpoint
CREATE INDEX `message_jobs_schedule_idx` ON `message_jobs` (`scheduledAt`);--> statement-breakpoint
CREATE INDEX `onboarding_progress_lead_idx` ON `onboarding_progress` (`consultationId`);--> statement-breakpoint
CREATE INDEX `consultations_assignee_idx` ON `consultations` (`assignedToUserId`);--> statement-breakpoint
CREATE INDEX `consultations_followup_idx` ON `consultations` (`nextFollowUpAt`);