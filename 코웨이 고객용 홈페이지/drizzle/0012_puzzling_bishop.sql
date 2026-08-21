CREATE TABLE `productPositions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`productId` varchar(96) NOT NULL,
	`sceneId` varchar(64) NOT NULL,
	`breakpoint` enum('desktop','tablet','mobile') NOT NULL,
	`leftPercent` varchar(32) NOT NULL,
	`topPercent` varchar(32) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `productPositions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `productRentalPlans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`productId` varchar(96) NOT NULL,
	`term` varchar(32) NOT NULL,
	`monthlyFee` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `productRentalPlans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` varchar(96) NOT NULL,
	`sceneId` varchar(64) NOT NULL,
	`name` varchar(160) NOT NULL,
	`category` varchar(96) NOT NULL,
	`model` varchar(160) NOT NULL,
	`manufacturerModelNumber` varchar(160),
	`powerConsumption` varchar(96),
	`powerValue` int,
	`powerUnit` varchar(32),
	`installationConditions` varchar(255),
	`badge` varchar(64),
	`image` varchar(1024) NOT NULL,
	`specsJson` json NOT NULL,
	`description` text,
	`monthlyFee` int NOT NULL,
	`placementLabel` varchar(160),
	`size` varchar(128) NOT NULL DEFAULT 'clamp(130px, 17vw, 260px)',
	`tagsJson` json,
	`visible` int NOT NULL DEFAULT 1,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`)
);
