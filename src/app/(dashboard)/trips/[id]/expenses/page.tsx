"use client";

import { useMemo, useState } from "react";
import { Receipt } from "lucide-react";
import { cn } from "@/lib/utils";
import { MemberMultiFilter } from "@/components/expenses/member-multi-filter";
import { deleteExpenseAction } from "@/app/actions/expenses";
import { useTrip } from "@/components/trips/trip-data";
import { ExpenseList } from "@/components/expenses/expense-list";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { BalanceSummary } from "@/components/expenses/balance-summary";
import { TripFundControls } from "@/components/expenses/trip-fund-controls";
import { ShareTripButton } from "@/components/trips/share-trip-button";
import {
  computeMemberNetBalances,
  computeSplitwiseSettlements,
} from "@/lib/utils/splitwise-settlements";

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

export default function ExpensesPage() {
  const { tripId, trip, members, expenses, me, isOwner, canEdit, refresh } = useTrip();
  const expenseMode = trip.expense_mode === "common_fund" ? "common_fund" : "splitwise";
  const [payerFilterIds, setPayerFilterIds] = useState<string[]>([]);
  /** Chỉ dùng trên màn hình hẹp; màn hình rộng hiện cả hai cột */
  const [view, setView] = useState<"list" | "settle">("list");

  async function handleDelete(expenseId: string) {
    const { error } = await deleteExpenseAction(expenseId);
    if (error) window.alert(error.message);
    await refresh("expenses");
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  const expensesForList = useMemo(() => {
    if (payerFilterIds.length === 0) return expenses;
    const set = new Set(payerFilterIds);
    return expenses.filter((e) => set.has(e.payer_id));
  }, [expenses, payerFilterIds]);

  const settlements = useMemo(
    () => computeSplitwiseSettlements(expenses, members),
    [expenses, members]
  );
  const netBalances = useMemo(
    () => computeMemberNetBalances(expenses, members),
    [expenses, members]
  );
  const myBalance = netBalances.find((b) => b.userId === me.id)?.balance ?? 0;
  // Vài khoản thì nhìn là thấy, không cần bộ lọc
  const showPayerFilter = expenses.length >= 6 || payerFilterIds.length > 0;


  const showBalanceBlock =
    expenseMode === "splitwise" &&
    expenses.length > 0 &&
    members.length > 0;

  const tabs = [
    { id: "list", label: "Khoản chi", count: expenses.length },
    { id: "settle", label: "Thanh toán", count: settlements.length },
  ] as const;

  return (
    <div
      className={cn(
        "mx-auto max-w-2xl space-y-4 py-2 sm:space-y-6 sm:py-4",
        showBalanceBlock && "lg:max-w-5xl"
      )}
    >
      <div className="sun-card p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">
              {expenseMode === "common_fund" ? "Tổng đã chi (quỹ)" : "Tổng chi phí"}
            </p>
            <p className="brutal-heading mt-0.5 text-4xl leading-tight tabular-nums !text-white sm:text-5xl">
              {formatVND(totalExpenses)}
            </p>
            {showBalanceBlock && myBalance !== 0 ? (
              <p className="mt-2 w-fit rounded-full bg-white px-3 py-1 text-sm font-semibold text-[#123640]">
                {myBalance > 0 ? "Bạn được nhận lại " : "Bạn cần trả "}
                <span className="tabular-nums">{formatVND(Math.abs(myBalance))}</span>
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <AddExpenseDialog
              tripId={tripId}
              members={members}
              expenseMode={expenseMode}
              currentUserId={me.id}
              onAdded={() => void refresh("expenses")}
            >
              <button className="brutal-btn-orange min-h-12 flex-1 px-5 text-sm sm:flex-none">
                Thêm chi phí
              </button>
            </AddExpenseDialog>
            <ShareTripButton
              tripId={tripId}
              scope="expenses"
              label="Chia sẻ"
              className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-white/90 px-4 text-sm font-semibold text-[#123640] disabled:opacity-60"
            />
          </div>
        </div>
      </div>

      <TripFundControls
        tripId={tripId}
        expenseMode={expenseMode}
        commonFundInitial={Number(trip.common_fund_initial ?? 0)}
        totalSpentVnd={totalExpenses}
        memberCount={members.length}
        canEdit={canEdit}
        onUpdated={() => void refresh("trip")}
      />

      {showBalanceBlock ? (
        <div
          className="glass-lens grid grid-cols-2 gap-1 rounded-full p-1 lg:hidden"
          role="group"
          aria-label="Chọn phần muốn xem"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={view === tab.id}
              onClick={() => setView(tab.id)}
              className={cn(
                "min-h-11 rounded-full px-3 text-sm font-semibold transition-colors",
                view === tab.id ? "bg-white brutal-shadow-sm" : "hover:bg-white/40"
              )}
            >
              {tab.label}{" "}
              <span className="font-normal tabular-nums">({tab.count})</span>
            </button>
          ))}
        </div>
      ) : null}

      <div
        className={cn(
          showBalanceBlock &&
            "lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-6"
        )}
      >
        <section
          className={cn(
            "space-y-3",
            showBalanceBlock && view !== "list" && "max-lg:hidden"
          )}
        >
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2",
              showBalanceBlock && !showPayerFilter && "max-lg:sr-only"
            )}
          >
            <h2
              className={cn(
                "brutal-heading text-xl",
                showBalanceBlock && "max-lg:sr-only"
              )}
            >
              Khoản chi
            </h2>
            {showPayerFilter ? (
              <MemberMultiFilter
                members={members}
                selectedUserIds={payerFilterIds}
                onChange={setPayerFilterIds}
                label="Người trả"
              />
            ) : null}
          </div>

          {expenses.length === 0 ? (
            <div className="brutal-card p-8 text-center">
              <Receipt className="mx-auto mb-3 size-10 text-[#123640]/60" strokeWidth={2} />
              <p className="brutal-heading text-lg">Chưa có chi phí</p>
              <p className="mt-1 text-sm text-[#123640]/75">
                Thêm khoản chi đầu tiên để bắt đầu theo dõi
              </p>
            </div>
          ) : expensesForList.length === 0 ? (
            <div className="brutal-card p-5 text-center text-sm">
              Không có chi phí nào khớp bộ lọc người trả.
            </div>
          ) : (
            <ExpenseList
              expenses={expensesForList}
              currentUserId={me.id}
              isOwner={isOwner}
              onDelete={handleDelete}
            />
          )}
        </section>

        {showBalanceBlock ? (
          <section className={cn("space-y-3", view !== "settle" && "max-lg:hidden")}>
            <h2 className="brutal-heading text-xl max-lg:sr-only">Thanh toán</h2>
            <BalanceSummary
              expenses={expenses}
              members={members}
              settlements={settlements}
              netBalances={netBalances}
              currentUserId={me.id}
              canSettle={canEdit}
              onSettled={() => refresh("expenses")}
            />
          </section>
        ) : null}
      </div>
    </div>
  );
}
