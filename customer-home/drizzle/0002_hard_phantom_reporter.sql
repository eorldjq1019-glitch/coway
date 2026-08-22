CREATE TABLE `auditLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorId` varchar(128) NOT NULL,
	`actorEmail` varchar(320),
	`action` varchar(96) NOT NULL,
	`entityType` varchar(64) NOT NULL,
	`entityId` varchar(128),
	`beforeJson` json,
	`afterJson` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auditLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `catalogTags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(96) NOT NULL,
	`label` varchar(96) NOT NULL,
	`active` int NOT NULL DEFAULT 1,
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `catalogTags_id` PRIMARY KEY(`id`),
	CONSTRAINT `catalogTags_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `sceneProductOrders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sceneId` varchar(64) NOT NULL,
	`productId` varchar(96) NOT NULL,
	`sortOrder` int NOT NULL,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`updatedBy` varchar(128) NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sceneProductOrders_id` PRIMARY KEY(`id`)
);
