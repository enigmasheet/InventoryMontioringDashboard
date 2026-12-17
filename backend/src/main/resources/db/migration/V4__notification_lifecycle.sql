-- Alert lifecycle: alerts can be resolved automatically when stock recovers.

ALTER TABLE notifications
    DROP CONSTRAINT ck_notifications_status;

ALTER TABLE notifications
    ADD CONSTRAINT ck_notifications_status CHECK (status IN ('UNREAD', 'READ', 'RESOLVED'));

ALTER TABLE notifications
    ADD COLUMN resolved_at TIMESTAMP(6) WITH TIME ZONE;

CREATE INDEX ix_notifications_product_status
    ON notifications (product_id, status);
