-- Remove only the redundant unique constraint/index. The canonical unique constraint
-- remains in place and the application uses the same (subscriber_id, news_id) key.
alter table public.newsletter_deliveries
  drop constraint if exists newsletter_deliveries_subscriber_news_unique;
