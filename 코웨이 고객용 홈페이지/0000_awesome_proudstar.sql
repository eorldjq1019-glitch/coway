CREATE TABLE `sharedRentalPlans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(16) NOT NULL,
	`productIds` json NOT NULL,
	`term` varchar(16) NOT NULL,
	`budget` varchar(24) NOT NULL,
	`monthlyTotal` int NOT NULL,
	`brandMessage` varchar(160) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sharedRentalPlans_id` PRIMARY KEY(`id`),
	CONSTRAINT `sharedRentalPlans_token_unique` UNIQUE(`token`)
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
