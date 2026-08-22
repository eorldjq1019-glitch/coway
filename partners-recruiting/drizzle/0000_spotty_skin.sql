CREATE TABLE `consultations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(40) NOT NULL,
	`phone` varchar(20) NOT NULL,
	`preferredTime` varchar(80) NOT NULL,
	`status` enum('new','contacted','qualified','closed','archived') NOT NULL DEFAULT 'new',
	`referralCode` varchar(32),
	`utmSource` varchar(120),
	`utmMedium` varchar(120),
	`utmCampaign` varchar(120),
	`consentAgreedAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consultations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `referral_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(32) NOT NULL,
	`label` varchar(80) NOT NULL,
	`ownerName` varchar(80),
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `referral_codes_id` PRIMARY KEY(`id`),
	CONSTRAINT `referral_codes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `site_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`settingKey` varchar(80) NOT NULL,
	`settingValue` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `site_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `site_settings_settingKey_unique` UNIQUE(`settingKey`)
);
--> statement-breakpoint
CREATE TABLE `tracking_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventType` enum('page_view','cta_click','form_started','form_submitted','kakao_click','referral_visit') NOT NULL,
	`path` varchar(255) NOT NULL,
	`visitorId` varchar(80) NOT NULL,
	`referralCode` varchar(32),
	`utmSource` varchar(120),
	`utmMedium` varchar(120),
	`utmCampaign` varchar(120),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tracking_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`name` text,
	`email` varchar(320),
	`loginMethod` varchar(64),
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_openId_unique` UNIQUE(`openId`)
);
--> statement-breakpoint
CREATE INDEX `consultations_created_at_idx` ON `consultations` (`createdAt`);--> statement-breakpoint
CREATE INDEX `consultations_status_idx` ON `consultations` (`status`);--> statement-breakpoint
CREATE INDEX `consultations_referral_idx` ON `consultations` (`referralCode`);--> statement-breakpoint
CREATE INDEX `referral_codes_enabled_idx` ON `referral_codes` (`enabled`);--> statement-breakpoint
CREATE INDEX `tracking_events_created_at_idx` ON `tracking_events` (`createdAt`);--> statement-breakpoint
CREATE INDEX `tracking_events_type_idx` ON `tracking_events` (`eventType`);--> statement-breakpoint
CREATE INDEX `tracking_events_referral_idx` ON `tracking_events` (`referralCode`);