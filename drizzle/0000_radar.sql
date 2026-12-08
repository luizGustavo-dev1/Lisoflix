CREATE TABLE "catalog_entries" (
	"provider_id" integer NOT NULL,
	"media_type" text NOT NULL,
	"tmdb_id" integer NOT NULL,
	"title" text NOT NULL,
	"original_title" text NOT NULL,
	"poster_path" text,
	"year" integer,
	"first_seen_run" integer NOT NULL,
	"first_seen_on" date NOT NULL,
	"last_seen_run" integer NOT NULL,
	"last_seen_on" date NOT NULL,
	"departed_on" date,
	CONSTRAINT "catalog_entries_provider_id_media_type_tmdb_id_pk" PRIMARY KEY("provider_id","media_type","tmdb_id")
);
--> statement-breakpoint
CREATE TABLE "sync_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"day" date NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text DEFAULT 'running' NOT NULL,
	"cursor" jsonb DEFAULT '{"task":0,"page":1}'::jsonb NOT NULL,
	"tasks" jsonb NOT NULL,
	"titles_seen" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "sync_runs_day_unique" UNIQUE("day")
);
--> statement-breakpoint
CREATE INDEX "catalog_entries_first_seen_on_idx" ON "catalog_entries" USING btree ("first_seen_on");--> statement-breakpoint
CREATE INDEX "catalog_entries_departed_on_idx" ON "catalog_entries" USING btree ("departed_on");--> statement-breakpoint
CREATE INDEX "catalog_entries_last_seen_run_idx" ON "catalog_entries" USING btree ("last_seen_run");