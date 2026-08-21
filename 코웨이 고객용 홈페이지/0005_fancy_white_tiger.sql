CREATE TABLE `operationNotes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`entityType` varchar(64) NOT NULL,
	`entityId` varchar(128) NOT NULL,
	`authorId` varchar(128) NOT NULL,
	`body` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `operationNotes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `operatorNotifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`recipientId` varchar(128) NOT NULL,
	`type` varchar(64) NOT NULL,
	`title` varchar(160) NOT NULL,
	`message` text NOT NULL,
	`entityType` varchar(64),
	`entityId` varchar(128),
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `operatorNotifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `publicationVersions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sceneId` varchar(64) NOT NULL,
	`versionNo` int NOT NULL,
	`status` enum('draft','pending_review','approved','published','rolled_back') NOT NULL,
	`productIds` json NOT NULL,
	`createdBy` varchar(128) NOT NULL,
	`approvedBy` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`publishedAt` timestamp,
	CONSTRAINT `publicationVersions_id` PRIMARY KEY(`id`)
);
