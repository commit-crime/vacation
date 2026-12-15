CREATE TYPE "public"."store_fulfillment_status" AS ENUM('unfulfilled', 'fulfilled');--> statement-breakpoint
CREATE TYPE "public"."store_payment_status" AS ENUM('pending_payment', 'paid', 'payment_expired', 'payment_failed', 'payment_review', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('customer', 'admin');--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "email_verification_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" uuid,
	"product_name" text NOT NULL,
	"product_slug" text NOT NULL,
	"image_path" text NOT NULL,
	"unit_price_cents" integer NOT NULL,
	"quantity" integer NOT NULL,
	"line_total_cents" integer NOT NULL,
	CONSTRAINT "order_items_quantity_positive" CHECK ("order_items"."quantity" > 0),
	CONSTRAINT "order_items_unit_price_nonnegative" CHECK ("order_items"."unit_price_cents" >= 0),
	CONSTRAINT "order_items_line_total_nonnegative" CHECK ("order_items"."line_total_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" text NOT NULL,
	"user_id" uuid,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text,
	"payment_status" "store_payment_status" DEFAULT 'pending_payment' NOT NULL,
	"fulfillment_status" "store_fulfillment_status" DEFAULT 'unfulfilled' NOT NULL,
	"subtotal_cents" integer NOT NULL,
	"shipping_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"currency" text DEFAULT 'usd' NOT NULL,
	"stripe_checkout_session_id" text,
	"stripe_payment_intent_id" text,
	"stripe_charge_id" text,
	"shipping_address" jsonb,
	"checkout_payload_hash" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"checkout_expires_at" timestamp with time zone,
	"inventory_released_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	"customer_confirmation_sent_at" timestamp with time zone,
	"staff_notification_sent_at" timestamp with time zone,
	CONSTRAINT "orders_subtotal_nonnegative" CHECK ("orders"."subtotal_cents" >= 0),
	CONSTRAINT "orders_shipping_nonnegative" CHECK ("orders"."shipping_cents" >= 0),
	CONSTRAINT "orders_total_nonnegative" CHECK ("orders"."total_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"summary" text NOT NULL,
	"description" text NOT NULL,
	"category" text DEFAULT 'Goods' NOT NULL,
	"image_path" text NOT NULL,
	"image_alt" text NOT NULL,
	"price_cents" integer NOT NULL,
	"compare_at_price_cents" integer,
	"inventory_count" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_price_nonnegative" CHECK ("products"."price_cents" >= 0),
	CONSTRAINT "products_compare_at_nonnegative" CHECK ("products"."compare_at_price_cents" is null or "products"."compare_at_price_cents" >= 0),
	CONSTRAINT "products_inventory_nonnegative" CHECK ("products"."inventory_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'customer' NOT NULL,
	"email_verified_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_events" ADD COLUMN "order_id" uuid;--> statement-breakpoint
ALTER TABLE "audit_events" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "processed_stripe_events" ADD COLUMN "order_id" uuid;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "email_verification_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "auth_sessions_token_hash_unique" ON "auth_sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "email_verification_tokens_token_hash_unique" ON "email_verification_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "email_verification_tokens_user_id_idx" ON "email_verification_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "order_items_order_id_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_product_id_idx" ON "order_items" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_order_number_unique" ON "orders" USING btree ("order_number");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_idempotency_key_unique" ON "orders" USING btree ("idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_stripe_checkout_session_id_unique" ON "orders" USING btree ("stripe_checkout_session_id");--> statement-breakpoint
CREATE INDEX "orders_user_id_idx" ON "orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "orders_customer_email_idx" ON "orders" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX "orders_payment_status_idx" ON "orders" USING btree ("payment_status");--> statement-breakpoint
CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_unique" ON "products" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "products_active_featured_idx" ON "products" USING btree ("active","featured");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" USING btree ("category");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "audit_events_order_id_idx" ON "audit_events" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "audit_events_user_id_idx" ON "audit_events" USING btree ("user_id");--> statement-breakpoint
INSERT INTO "products" ("slug", "name", "summary", "description", "category", "image_path", "image_alt", "price_cents", "compare_at_price_cents", "inventory_count", "active", "featured") VALUES
('canvas-weekender-bag', 'Canvas Weekender Bag', 'A durable soft-sided bag sized for two- or three-day escapes.', 'A structured canvas weekender with reinforced handles, a wide opening, interior pockets, and enough room for a few days away without feeling bulky.', 'Bags', '/media/products/weekender-bag.svg', 'Illustration of a brown canvas weekender bag', 12800, 14800, 12, true, true),
('insulated-trail-bottle', 'Insulated Trail Bottle', 'A double-wall bottle that keeps drinks cold on long days out.', 'A 24-ounce insulated stainless bottle with a powder-coated finish, leak-resistant cap, and cupholder-friendly shape for commutes, trailheads, and beach days.', 'Drinkware', '/media/products/insulated-bottle.svg', 'Illustration of a green insulated bottle', 4200, null, 30, true, true),
('linen-travel-journal', 'Linen Travel Journal', 'A lay-flat journal for notes, sketches, lists, and small memories.', 'A clothbound journal with thick blank pages, a ribbon marker, and a lay-flat binding that works equally well for planning, sketching, and collecting small moments.', 'Paper goods', '/media/products/travel-journal.svg', 'Illustration of a cream and coral travel journal', 2800, null, 20, true, true),
('packing-cube-set', 'Packing Cube Set', 'Three lightweight cubes that keep a bag sorted without adding bulk.', 'A nested set of three zippered packing cubes in complementary colors. Use them for clothing, cables, toiletries, or separating clean clothes from worn ones.', 'Organization', '/media/products/packing-cubes.svg', 'Illustration of colorful packing cubes', 3600, 4400, 18, true, false),
('stoneware-camp-mug', 'Stoneware Camp Mug', 'A weighty ceramic mug made for slow coffee and porch mornings.', 'A glazed stoneware mug with a generous handle and comfortable weight. It is designed for quiet mornings at home, cabins, campsites, and everywhere in between.', 'Drinkware', '/media/products/camp-mug.svg', 'Illustration of a coral stoneware mug', 2400, null, 24, true, false),
('woven-beach-towel', 'Woven Beach Towel', 'A soft striped towel that packs flat and dries quickly.', 'A woven cotton towel with warm stripes and a flat packable weave. Large enough for the beach, light enough for a carry-on, and soft enough for everyday use.', 'Home', '/media/products/woven-towel.svg', 'Illustration of a striped woven towel', 5400, null, 15, true, false);
