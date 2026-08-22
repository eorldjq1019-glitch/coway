CREATE TABLE `scheduledPublications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`taskUid` varchar(65) NOT NULL,
	`sceneId` varchar(64) NOT NULL,
	`productIds` json NOT NULL,
	`publishAt` timestamp NOT NULL,
	`timezone` varchar(64) NOT NULL DEFAULT 'Asia/Seoul',
	`status` enum('scheduled','completed','cancelled','failed') NOT NULL DEFAULT 'scheduled',
	`createdBy` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scheduledPublications_id` PRIMARY KEY(`id`),
	CONSTRAINT `scheduledPublications_taskUid_unique` UNIQUE(`taskUid`)
);
