-- CreateTable
CREATE TABLE "pulse_agent_hit" (
    "id" UUID NOT NULL,
    "website_id" UUID NOT NULL,
    "agent" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'server',
    "method" TEXT NOT NULL DEFAULT 'GET',
    "path" TEXT NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 200,
    "duration_ms" INTEGER,
    "referrer" TEXT,
    "user_agent" TEXT,
    "visitor_key" TEXT NOT NULL,
    "country" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pulse_agent_hit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pulse_agent_setting" (
    "website_id" UUID NOT NULL,
    "goals" JSONB NOT NULL DEFAULT '[]',
    "ingest_key" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pulse_agent_setting_pkey" PRIMARY KEY ("website_id")
);

-- CreateIndex
CREATE INDEX "pulse_agent_hit_website_id_created_at_idx" ON "pulse_agent_hit"("website_id", "created_at");

-- CreateIndex
CREATE INDEX "pulse_agent_hit_website_id_agent_created_at_idx" ON "pulse_agent_hit"("website_id", "agent", "created_at");

-- AddForeignKey
ALTER TABLE "pulse_agent_hit" ADD CONSTRAINT "pulse_agent_hit_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pulse_agent_setting" ADD CONSTRAINT "pulse_agent_setting_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
