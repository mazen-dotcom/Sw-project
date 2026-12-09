-- MySQL 8.0.16+ / MariaDB 10.2+
-- UUID values are stored as CHAR(36), for example: UUID().
-- InnoDB is required for foreign keys and cascading deletes.

CREATE DATABASE IF NOT EXISTS `sw_project`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `sw_project`;

CREATE TABLE IF NOT EXISTS `Users` (
    `UserId` CHAR(36) NOT NULL,
    `Name` VARCHAR(100) NOT NULL,
    `Email` VARCHAR(256) NOT NULL,
    `PasswordHash` VARCHAR(500) NOT NULL,
    PRIMARY KEY (`UserId`),
    CONSTRAINT `uq_users_email` UNIQUE (`Email`)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS `Appointments` (
    `AppointmentId` CHAR(36) NOT NULL,
    `UserId` CHAR(36) NOT NULL,
    `Title` VARCHAR(200) NOT NULL,
    `StartTime` DATETIME NOT NULL,
    `EndTime` DATETIME NOT NULL,
    `Location` VARCHAR(300) NOT NULL,
    PRIMARY KEY (`AppointmentId`),
    CONSTRAINT `fk_appointments_user`
        FOREIGN KEY (`UserId`)
        REFERENCES `Users` (`UserId`)
        ON DELETE CASCADE,
    CONSTRAINT `chk_appointments_end_time`
        CHECK (`EndTime` > `StartTime`),
    INDEX `idx_appointments_user_id` (`UserId`)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS `Tasks` (
    `TaskId` CHAR(36) NOT NULL,
    `UserId` CHAR(36) NOT NULL,
    `Title` VARCHAR(200) NOT NULL,
    `DueDate` DATETIME NOT NULL,
    `Priority` VARCHAR(50) NOT NULL,
    `Status` VARCHAR(20) NOT NULL DEFAULT 'TODO',
    PRIMARY KEY (`TaskId`),
    CONSTRAINT `fk_tasks_user`
        FOREIGN KEY (`UserId`)
        REFERENCES `Users` (`UserId`)
        ON DELETE CASCADE,
    CONSTRAINT `chk_tasks_status`
        CHECK (`Status` IN ('TODO', 'IN_PROGRESS', 'DONE')),
    INDEX `idx_tasks_user_id` (`UserId`)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS `Goals` (
    `GoalId` CHAR(36) NOT NULL,
    `UserId` CHAR(36) NOT NULL,
    `Title` VARCHAR(200) NOT NULL,
    `TargetValue` DECIMAL(18, 2) NOT NULL,
    `ProgressValue` DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    `TargetDate` DATE NOT NULL,
    PRIMARY KEY (`GoalId`),
    CONSTRAINT `fk_goals_user`
        FOREIGN KEY (`UserId`)
        REFERENCES `Users` (`UserId`)
        ON DELETE CASCADE,
    CONSTRAINT `chk_goals_target_value`
        CHECK (`TargetValue` > 0),
    CONSTRAINT `chk_goals_progress_value`
        CHECK (`ProgressValue` >= 0),
    INDEX `idx_goals_user_id` (`UserId`)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS `Events` (
    `EventId` CHAR(36) NOT NULL,
    `UserId` CHAR(36) NOT NULL,
    `Title` VARCHAR(200) NOT NULL,
    `EventDateTime` DATETIME NOT NULL,
    `NotificationsEnabled` BOOLEAN NOT NULL DEFAULT FALSE,
    `NotifyBeforeMinutes` INT NOT NULL DEFAULT 0,
    PRIMARY KEY (`EventId`),
    CONSTRAINT `fk_events_user`
        FOREIGN KEY (`UserId`)
        REFERENCES `Users` (`UserId`)
        ON DELETE CASCADE,
    CONSTRAINT `chk_events_notify_before_minutes`
        CHECK (`NotifyBeforeMinutes` >= 0),
    INDEX `idx_events_user_id` (`UserId`)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS `Budgets` (
    `BudgetId` CHAR(36) NOT NULL,
    `UserId` CHAR(36) NOT NULL,
    `AllocatedAmount` DECIMAL(18, 2) NOT NULL,
    `Period` VARCHAR(50) NOT NULL,
    `Category` VARCHAR(100) NOT NULL,
    PRIMARY KEY (`BudgetId`),
    CONSTRAINT `fk_budgets_user`
        FOREIGN KEY (`UserId`)
        REFERENCES `Users` (`UserId`)
        ON DELETE CASCADE,
    CONSTRAINT `chk_budgets_allocated_amount`
        CHECK (`AllocatedAmount` > 0),
    CONSTRAINT `uq_budgets_user_period_category`
        UNIQUE (`UserId`, `Period`, `Category`)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS `Expenses` (
    `ExpenseId` CHAR(36) NOT NULL,
    `UserId` CHAR(36) NOT NULL,
    `Amount` DECIMAL(18, 2) NOT NULL,
    `ExpenseDate` DATE NOT NULL,
    `Category` VARCHAR(100) NOT NULL,
    `Description` VARCHAR(500) NULL,
    PRIMARY KEY (`ExpenseId`),
    CONSTRAINT `fk_expenses_user`
        FOREIGN KEY (`UserId`)
        REFERENCES `Users` (`UserId`)
        ON DELETE CASCADE,
    CONSTRAINT `chk_expenses_amount`
        CHECK (`Amount` > 0),
    INDEX `idx_expenses_user_id` (`UserId`)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS `Notifications` (
    `NotificationId` CHAR(36) NOT NULL,
    `UserId` CHAR(36) NOT NULL,
    `Message` VARCHAR(1000) NOT NULL,
    `Type` VARCHAR(30) NOT NULL,
    `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `IsRead` TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (`NotificationId`),
    CONSTRAINT `fk_notifications_user`
        FOREIGN KEY (`UserId`)
        REFERENCES `Users` (`UserId`)
        ON DELETE CASCADE,
    CONSTRAINT `chk_notifications_type`
        CHECK (
            `Type` IN (
                'BUDGET_THRESHOLD',
                'BUDGET_EXCEEDED',
                'EVENT_REMINDER',
                'CONFLICT_ALERT'
            )
        ),
    INDEX `idx_notifications_user_id` (`UserId`)
) ENGINE = InnoDB;

-- For an existing Notifications table created before IsRead was added
-- (MariaDB/XAMPP syntax):
ALTER TABLE `Notifications`
    ADD COLUMN IF NOT EXISTS `IsRead` TINYINT(1) NOT NULL DEFAULT 0 AFTER `CreatedAt`;

-- Example: create a user with a database-generated UUID.
-- INSERT INTO `Users` (`UserId`, `Name`, `Email`, `PasswordHash`)
-- VALUES (UUID(), 'Example User', 'user@example.com', 'password-hash');

-- Deleting a user also deletes their appointments, tasks, goals, events,
-- budgets, expenses, and notifications through ON DELETE CASCADE.
-- DELETE FROM `Users` WHERE `Email` = 'user@example.com';
