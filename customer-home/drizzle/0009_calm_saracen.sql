CREATE TABLE `consultationQuotes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`versionNo` int NOT NULL,
	`status` enum('draft','sent','accepted','expired','superseded') NOT NULL DEFAULT 'draft',
	`quoteJson` json NOT NULL,
	`monthlyTotal` int NOT NULL,
	`expiresAt` timestamp,
	`pdfKey` varchar(512),
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`sentAt` timestamp,
	CONSTRAINT `consultationQuotes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `installationAssessments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`regionCode` varchar(32),
	`serviceable` int NOT NULL DEFAULT 0,
	`firstAvailableAt` timestamp,
	`status` enum('pending','reviewing','approved','needs_visit','not_serviceable') NOT NULL DEFAULT 'pending',
	`checklistJson` json NOT NULL,
	`sitePhotoKeys` json,
	`reviewedBy` varchar(128),
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `installationAssessments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `privacyRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int,
	`requestType` enum('access','delete','anonymize','marketing_opt_out') NOT NULL,
	`status` enum('received','verifying','completed','rejected') NOT NULL DEFAULT 'received',
	`requesterEmail` varchar(320),
	`requesterPhone` varchar(40),
	`dueAt` timestamp NOT NULL,
	`resolvedBy` varchar(128),
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `privacyRequests_id` PRIMARY KEY(`id`)
);
