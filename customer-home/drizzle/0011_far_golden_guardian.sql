CREATE TABLE `businessAccounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationUnitId` int,
	`companyName` varchar(200) NOT NULL,
	`businessNumber` varchar(64),
	`contactName` varchar(120) NOT NULL,
	`contactEmail` varchar(320),
	`contactPhone` varchar(40),
	`status` enum('prospect','qualified','quote','won','lost') NOT NULL DEFAULT 'prospect',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `businessAccounts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contractHandoffs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int,
	`quoteId` int,
	`status` enum('not_ready','ready_for_provider','provider_connected','sent','signed','void') NOT NULL DEFAULT 'not_ready',
	`providerKey` varchar(96),
	`payloadJson` json NOT NULL,
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `contractHandoffs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integrationSyncJobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`connector` varchar(96) NOT NULL,
	`entityType` varchar(96) NOT NULL,
	`entityId` varchar(128) NOT NULL,
	`action` varchar(96) NOT NULL,
	`payloadJson` json NOT NULL,
	`status` enum('pending','retrying','succeeded','failed','paused') NOT NULL DEFAULT 'pending',
	`attemptCount` int NOT NULL DEFAULT 0,
	`lastError` text,
	`nextRetryAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `integrationSyncJobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `operationalIncidents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(200) NOT NULL,
	`severity` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`status` enum('open','investigating','mitigated','resolved') NOT NULL DEFAULT 'open',
	`affectedService` varchar(120) NOT NULL,
	`ownerId` varchar(128),
	`details` text,
	`detectedAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	CONSTRAINT `operationalIncidents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizationUnits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`unitType` enum('headquarters','branch','partner','dealer') NOT NULL DEFAULT 'headquarters',
	`code` varchar(48) NOT NULL,
	`parentId` int,
	`active` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organizationUnits_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizationUnits_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `recoveryDrills` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scope` varchar(160) NOT NULL,
	`status` enum('planned','running','passed','failed') NOT NULL DEFAULT 'planned',
	`targetRpoMinutes` int NOT NULL DEFAULT 1440,
	`targetRtoMinutes` int NOT NULL DEFAULT 240,
	`evidenceJson` json,
	`performedBy` varchar(128),
	`performedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `recoveryDrills_id` PRIMARY KEY(`id`)
);
