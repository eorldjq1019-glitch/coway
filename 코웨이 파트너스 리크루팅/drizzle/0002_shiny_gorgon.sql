ALTER TABLE `consultations` ADD `completionToken` varchar(64);--> statement-breakpoint
ALTER TABLE `consultations` ADD CONSTRAINT `consultations_completionToken_unique` UNIQUE(`completionToken`);