ALTER TABLE `consultationRequests` ADD `portalToken` varchar(48);--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `portalExpiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD `portalLastAccessAt` timestamp;--> statement-breakpoint
ALTER TABLE `consultationRequests` ADD CONSTRAINT `consultationRequests_portalToken_unique` UNIQUE(`portalToken`);