"use client";

import { useMemo, useState } from "react";
import { PiggyBank, Receipt } from "lucide-react";
import { cn } from "@/lib/utils";
import { MemberMultiFilter } from "@/components/expenses/member-multi-filter";
import { deleteExpenseAction } from "@/app/actions/expenses";
import { useTrip } from "@/components/trips/trip-data";
import { ExpenseList } from "@/components/expenses/expense-list";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { BalanceSummary } from "@/components/expenses/balance-summary";
import { SpendSummary } from "@/components/expenses/spend-summary";
import { ExpenseModeSwitch } from "@/components/expenses/expense-mode-switch";
import { FundDialog } from "@/components/expenses/fund-dialog";
import { ShareTripButton } from "@/components/trips/share-trip-button";
import {
  computeMemberNetBalances,
  computeSplitwiseSettlements,
} from "@/lib/utils/splitwise-settlements";

const whiteButton =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-white/90 text-sm font-semibold text-[#123640] disabled:opacity-60";

export default function ExpensesPage() {
  const { tripId, trip, members, expenses, me, isOwner, canEdit, refresh } = useTrip();
  const expenseMode = trip.expense_mode === "common_fund" ? "common_fund" : "splitwise";
  const isFund = expenseMode === "common_fund";
  const fund = isFund ? Number(trip.common_fund_initial ?? 0) : 0;
  const [payerFilterIds, setPayerFilterIds] = useState<string[]>([]);
  /** Chỉ dùng trên màn hình hẹp; màn hình rộng hiện cả hai cột */
  const [view, setView] = useState<"list" | "settle">("list");

  async function handleDelete(expenseId: string) {
    const { error } = await deleteExpenseAction(expenseId);
    if (error) window.alert(error.message);
    await refresh("expenses");
  }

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
        "mx-auto max-w-2xl space-y-3 sm:space-y-5",
        showBalanceBlock && "lg:max-w-5xl",
        isFund && "lg:max-w-4xl"
      )}
    >
      <div
        className={cn(
          "sun-card flex flex-col gap-3 p-4 sm:gap-6 sm:p-5",
          isFund ? "lg:flex-row lg:items-center" : "sm:flex-row sm:items-center"
        )}
      >
        <SpendSummary
          label={isFund ? "Đã chi, chưa nhập tiền góp" : "Tổng chi phí"}
          expenses={expenses}
          balance={showBalanceBlock ? myBalance : 0}
          fund={fund}
        />
        <div className="flex shrink-0 items-center gap-2">
          {canEdit ? (
            <AddExpenseDialog
              tripId={tripId}
              members={members}
              expenseMode={expenseMode}
              currentUserId={me.id}
              onAdded={() => void refresh("expenses")}
            >
              <button className="brutal-btn-orange min-h-11 flex-1 px-5 text-sm sm:flex-none">
                Thêm chi phí
              </button>
            </AddExpenseDialog>
          ) : null}
          {canEdit && isFund ? (
            <FundDialog>
              <button className={cn(whiteButton, "gap-1.5 px-4 max-sm:flex-1")}>
                <PiggyBank className="size-4" strokeWidth={2} aria-hidden />
                Góp quỹ
              </button>
            </FundDialog>
          ) : null}
          <ShareTripButton
            tripId={tripId}
            scope="expenses"
            label={<span className={isFund ? "max-sm:sr-only" : undefined}>Chia sẻ</span>}
            className={cn(whiteButton, "gap-1.5", isFund ? "max-sm:size-11 sm:px-4" : "px-4")}
          />
        </div>
      </div>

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

      <ExpenseModeSwitch />
    </div>
  );
}
