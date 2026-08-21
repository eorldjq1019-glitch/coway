CREATE TABLE `consultationActivities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`type` enum('created','assigned','stage_changed','contact_attempt','note','quote','reminder','installation_review','consent','contract_ready') NOT NULL,
	`channel` enum('internal','kakao','sms','email','phone') NOT NULL DEFAULT 'internal',
	`actorId` varchar(128),
	`body` text,
	`metadataJson` json,
	`dueAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consultationActivities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `customerNotificationJobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`channel` enum('kakao','sms','email') NOT NULL,
	`templateKey` varchar(96) NOT NULL,
	`payloadJson` json NOT NULL,
	`status` enum('draft','scheduled','queued','sent','failed','cancelled') NOT NULL DEFAULT 'draft',
	`scheduledAt` timestamp,
	`sentAt` timestamp,
	`failureReason` text,
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `customerNotificationJobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `leadStage` enum('new','qualified','consulting','quote_sent','installation_review','won','lost','on_hold') DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `priority` enum('low','normal','high','urgent') DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `assigneeId` varchar(128);--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `assigneeName` varchar(160);--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `nextActionAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `slaDueAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `lastContactedAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `preferredChannel` enum('kakao','sms','email','phone') DEFAULT 'phone' NOT NULL;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `marketingConsentAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `origin` varchar(64) DEFAULT 'home_tour' NOT NULL;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `contractReadiness` enum('not_ready','consultation','quote_ready','future_contract') DEFAULT 'consultation' NOT NULL;