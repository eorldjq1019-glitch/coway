CREATE TABLE `consultationQualityReviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultationId` int NOT NULL,
	`reviewerId` varchar(128) NOT NULL,
	`score` int NOT NULL,
	`checklistJson` json NOT NULL,
	`coachingNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consultationQualityReviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `conversionExperiments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`status` enum('draft','running','paused','completed') NOT NULL DEFAULT 'draft',
	`target` varchar(96) NOT NULL,
	`variantsJson` json NOT NULL,
	`goalEvent` varchar(96) NOT NULL,
	`startsAt` timestamp,
	`endsAt` timestamp,
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `conversionExperiments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `productCompatibilityRules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`ruleType` enum('compatible','recommended','requires_review','excluded') NOT NULL,
	`productIds` json NOT NULL,
	`message` text NOT NULL,
	`active` int NOT NULL DEFAULT 1,
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `productCompatibilityRules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `promotionRules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`description` text,
	`status` enum('draft','active','paused','expired') NOT NULL DEFAULT 'draft',
	`priority` int NOT NULL DEFAULT 100,
	`conditionsJson` json NOT NULL,
	`benefitJson` json NOT NULL,
	`startsAt` timestamp,
	`endsAt` timestamp,
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `promotionRules_id` PRIMARY KEY(`id`)
);
