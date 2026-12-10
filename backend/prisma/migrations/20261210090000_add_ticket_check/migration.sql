ALTER TABLE "TravelRequest" ADD COLUMN "ticketHash" TEXT;
ALTER TABLE "TravelRequest" ADD COLUMN "ticketData" JSONB;
ALTER TABLE "TravelRequest" ADD COLUMN "ticketWarnings" TEXT[] DEFAULT ARRAY[]::TEXT[];
