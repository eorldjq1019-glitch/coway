CREATE TABLE `consultationRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`email` varchar(320),
	`preferredAt` timestamp NOT NULL,
	`timezone` varchar(64) NOT NULL DEFAULT 'Asia/Seoul',
	`planJson` json NOT NULL,
	`sourceToken` varchar(32),
	`consentAt` timestamp NOT NULL,
	`status` enum('new','contacted','scheduled','completed','cancelled') NOT NULL DEFAULT 'new',
	`operatorNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `consultationRequests_id` PRIMARY KEY(`id`)
);
