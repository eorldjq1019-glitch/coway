CREATE TABLE `scheduledPublicationRuns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`taskUid` varchar(65) NOT NULL,
	`sceneId` varchar(64) NOT NULL,
	`status` enum('running','completed','failed','retrying') NOT NULL,
	`attempt` int NOT NULL DEFAULT 1,
	`errorMessage` text,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`finishedAt` timestamp,
	CONSTRAINT `scheduledPublicationRuns_id` PRIMARY KEY(`id`)
);
