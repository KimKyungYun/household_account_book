-- 월급일 기준 기간과 기간 마감(남은 돈 정리).
--
--  1. 월급일(fiscalStartDay) 범위를 1~28 에서 1~31 로 넓힌다. 29~31 은 짧은 달에서 말일로 맞춘다.
--  2. PeriodClosing — 가구·기간마다 한 줄. 남은 돈을 자산에 넣었는지(SAVED) 넘겼는지(SKIPPED) 남긴다.
--     자산에 넣은 '옮긴 돈' 거래를 지우면 기록도 함께 지워져 그 기간을 다시 정리할 수 있다.
--  3. 새 테이블에도 RLS 를 켠다 (20261021090000_lock_data_api 와 같은 규칙).

ALTER TABLE "Household" DROP CONSTRAINT "household_fiscal_start_day_range";
ALTER TABLE "Household" ADD CONSTRAINT "household_fiscal_start_day_range"
  CHECK ("fiscalStartDay" BETWEEN 1 AND 31);

CREATE TYPE "PeriodClosingStatus" AS ENUM ('SAVED', 'SKIPPED');

CREATE TABLE "PeriodClosing" (
    "id" TEXT NOT NULL,
    "householdId" TEXT NOT NULL,
    "periodKey" CHAR(7) NOT NULL,
    "status" "PeriodClosingStatus" NOT NULL,
    "leftAmount" INTEGER NOT NULL,
    "transactionId" TEXT,
    "memberId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PeriodClosing_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PeriodClosing_transactionId_key" ON "PeriodClosing"("transactionId");
CREATE UNIQUE INDEX "PeriodClosing_householdId_periodKey_key" ON "PeriodClosing"("householdId", "periodKey");

ALTER TABLE "PeriodClosing" ADD CONSTRAINT "PeriodClosing_householdId_fkey"
  FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PeriodClosing" ADD CONSTRAINT "PeriodClosing_transactionId_fkey"
  FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 넣은 기록은 거래가 있어야 하고, 넘긴 기록은 거래가 없어야 한다.
ALTER TABLE "PeriodClosing" ADD CONSTRAINT "period_closing_tx_matches_status"
  CHECK (("status" = 'SAVED') = ("transactionId" IS NOT NULL));

ALTER TABLE "PeriodClosing" ENABLE ROW LEVEL SECURITY;
