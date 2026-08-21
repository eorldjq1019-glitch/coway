ALTER TABLE `consultations` ADD `preferredTimeSlot` varchar(40);--> statement-breakpoint
ALTER TABLE `consultations` ADD `preferredContactMethod` varchar(24) DEFAULT '전화' NOT NULL;