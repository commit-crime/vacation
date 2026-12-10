CREATE TYPE "public"."offering_type" AS ENUM('package', 'rental');--> statement-breakpoint
CREATE TYPE "public"."reservation_status" AS ENUM('held', 'confirmed', 'expired', 'cancelled_refund_pending', 'cancelled_refunded', 'cancelled_refund_failed', 'cancelled_no_refund');--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reservation_id" uuid,
	"event_type" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "processed_stripe_events" (
	"stripe_event_id" text PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"reservation_id" uuid,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit_windows" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offering_id" text NOT NULL,
	"offering_title" text NOT NULL,
	"offering_type" "offering_type" NOT NULL,
	"departure_id" text,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"guest_count" integer NOT NULL,
	"status" "reservation_status" DEFAULT 'held' NOT NULL,
	"hold_expires_at" timestamp with time zone,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text,
	"amount_total_cents" integer NOT NULL,
	"price_snapshot" jsonb NOT NULL,
	"amount_refunded_cents" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'usd' NOT NULL,
	"stripe_checkout_session_id" text,
	"stripe_payment_intent_id" text,
	"stripe_charge_id" text,
	"stripe_refund_id" text,
	"cancellation_token_hash" text,
	"cancellation_token_ciphertext" text,
	"cancellation_policy_snapshot" jsonb NOT NULL,
	"policy_acknowledged_at" timestamp with time zone,
	"timezone" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"customer_confirmation_sent_at" timestamp with time zone,
	"staff_notification_sent_at" timestamp with time zone,
	"cancellation_email_sent_at" timestamp with time zone,
	"staff_cancellation_sent_at" timestamp with time zone,
	CONSTRAINT "reservations_guest_count_positive" CHECK ("reservations"."guest_count" > 0),
	CONSTRAINT "reservations_amount_total_nonnegative" CHECK ("reservations"."amount_total_cents" >= 0),
	CONSTRAINT "reservations_amount_refunded_nonnegative" CHECK ("reservations"."amount_refunded_cents" >= 0)
);
--> statement-breakpoint
CREATE INDEX "audit_events_reservation_id_idx" ON "audit_events" USING btree ("reservation_id");--> statement-breakpoint
CREATE INDEX "reservations_inventory_idx" ON "reservations" USING btree ("offering_id","departure_id","status","start_date","end_date");--> statement-breakpoint
CREATE INDEX "reservations_offering_id_idx" ON "reservations" USING btree ("offering_id");--> statement-breakpoint
CREATE INDEX "reservations_departure_id_idx" ON "reservations" USING btree ("departure_id");--> statement-breakpoint
CREATE INDEX "reservations_status_idx" ON "reservations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "reservations_customer_email_idx" ON "reservations" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX "reservations_payment_intent_idx" ON "reservations" USING btree ("stripe_payment_intent_id");--> statement-breakpoint
CREATE INDEX "reservations_cancellation_token_hash_idx" ON "reservations" USING btree ("cancellation_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "reservations_stripe_checkout_session_id_unique" ON "reservations" USING btree ("stripe_checkout_session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reservations_idempotency_key_unique" ON "reservations" USING btree ("idempotency_key");