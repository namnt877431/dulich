"use client";

import { useEffect, useMemo, useState, useCallback, use } from "react";
import { DollarSign, CreditCard, Users } from "lucide-react";
import { MemberMultiFilter } from "@/components/expenses/member-multi-filter";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/use-user";
import { ExpenseCard } from "@/components/expenses/expense-card";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { BalanceSummary } from "@/components/expenses/balance-summary";
import { TripFundControls } from "@/components/expenses/trip-fund-controls";
import { ShareTripButton } from "@/components/trips/share-trip-button";
import { cn } from "@/lib/utils";
import type {
  ExpenseMode,
  ExpenseWithSplits,
  TripMember,
  Profile,
} from "@/lib/types/database";

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

type MemberWithProfile = TripMember & { profiles: Profile };

export default function ExpensesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: tripId } = use(params);
  const supabase = useMemo(() => createClient(), []);
  const { user } = useUser();
  const [expenses, setExpenses] = useState<ExpenseWithSplits[]>([]);
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [expenseMode, setExpenseMode] = useState<ExpenseMode>("splitwise");
  const [commonFundInitial, setCommonFundInitial] = useState(0);
  const [loading, setLoading] = useState(true);
  const [payerFilterIds, setPayerFilterIds] = useState<string[]>([]);

  const fetchExpenses = useCallback(async () => {
    const { data, error } = await supabase
      .from("expenses")
      .select(
        `
        *,
        profiles!payer_id(*),
        expense_splits(*, profiles(*))
      `
      )
      .eq("trip_id", tripId)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setExpenses(data as unknown as ExpenseWithSplits[]);
    }
  }, [tripId, supabase]);

  const fetchMembers = useCallback(async () => {
    const { data, error } = await supabase
      .from("trip_members")
      .select("*, profiles(*)")
      .eq("trip_id", tripId);

    if (!error && data) {
      setMembers(data as unknown as MemberWithProfile[]);
    }
  }, [tripId, supabase]);

  const fetchTripFund = useCallback(async () => {
    const { data, error } = await supabase
      .from("trips")
      .select("expense_mode, common_fund_initial")
      .eq("id", tripId)
      .single();

    if (!error && data) {
      const raw = data as {
        expense_mode?: ExpenseMode | null;
        common_fund_initial?: number | null;
      };
      const m = raw.expense_mode;
      setExpenseMode(
        m === "common_fund" || m === "splitwise" ? m : "splitwise"
      );
      setCommonFundInitial(Number(raw.common_fund_initial ?? 0));
    }
  }, [tripId, supabase]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchExpenses(), fetchMembers(), fetchTripFund()]);
  }, [fetchExpenses, fetchMembers, fetchTripFund]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await refreshAll();
      setLoading(false);
    }
    init();
  }, [refreshAll]);

  useEffect(() => {
    const channel = supabase
      .channel(`expenses-${tripId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expenses",
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          fetchExpenses();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expense_splits",
        },
        () => {
          fetchExpenses();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "trips",
          filter: `id=eq.${tripId}`,
        },
        () => {
          fetchTripFund();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tripId, supabase, fetchExpenses, fetchTripFund]);

  async function handleDelete(expenseId: string) {
    await supabase.from("expense_splits").delete().eq("expense_id", expenseId);
    await supabase.from("expenses").delete().eq("id", expenseId);
    fetchExpenses();
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  const expensesForList = useMemo(() => {
    if (payerFilterIds.length === 0) return expenses;
    const set = new Set(payerFilterIds);
    return expenses.filter((e) => set.has(e.payer_id));
  }, [expenses, payerFilterIds]);

  const myRole = members.find((m) => m.user_id === user?.id)?.role;
  const canEditFund = myRole === "owner" || myRole === "editor";

  const showBalanceBlock =
    expenseMode === "splitwise" &&
    expenses.length > 0 &&
    members.length > 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="brutal-card p-8 text-center">
          <DollarSign
            className="size-10 mx-auto mb-3 animate-pulse"
            strokeWidth={2.5}
          />
          <p className="brutal-heading text-lg">ĐANG TẢI CHI PHÍ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-2 py-4 space-y-4 sm:py-6 sm:space-y-6">
      <TripFundControls
        tripId={tripId}
        expenseMode={expenseMode}
        commonFundInitial={commonFundInitial}
        totalSpentVnd={totalExpenses}
        memberCount={members.length}
        canEdit={canEditFund}
        onUpdated={refreshAll}
      />

      <div className="brutal-card p-4 bg-[#A3E635] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-black/60 flex items-center gap-1 sm:text-xs">
              <CreditCard className="size-3.5" strokeWidth={2.5} />
              {expenseMode === "common_fund" ? "TỔNG ĐÃ CHI (QUỸ)" : "TỔNG CHI PHÍ"}
            </p>
            <p className="brutal-heading text-2xl mt-0.5 leading-tight sm:mt-1 sm:text-4xl">
              {formatVND(totalExpenses)}
            </p>
            <p className="text-xs font-bold mt-1 flex items-center gap-1 sm:text-sm">
              <Users className="size-3.5" strokeWidth={2.5} />
              {expenses.length} khoản chi • {members.length} thành viên
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            <ShareTripButton
              tripId={tripId}
              scope="expenses"
              label="Chia sẻ chi phí"
              className="inline-flex w-full items-center justify-center gap-1 border-2 border-black bg-white px-3 py-2 text-xs font-black uppercase shadow-[2px_2px_0_0_#000] transition-all hover:translate-x-px hover:translate-y-px hover:shadow-none disabled:opacity-60 sm:w-auto sm:py-2.5"
            />
            <AddExpenseDialog
              tripId={tripId}
              members={members}
              expenseMode={expenseMode}
              currentUserId={user?.id ?? null}
              onAdded={fetchExpenses}
            >
              <button className="brutal-btn-orange w-full px-4 py-2.5 text-xs sm:w-auto sm:px-5 sm:py-3 sm:text-sm">
                THÊM CHI PHÍ
              </button>
            </AddExpenseDialog>
          </div>
        </div>
      </div>

      {/* Expense list */}
      <div className="space-y-4">
        <div
          className={cn(
            showBalanceBlock &&
              "flex max-sm:flex-row max-sm:items-baseline max-sm:justify-between max-sm:gap-3"
          )}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <h2 className="brutal-heading text-xl flex items-center gap-2">
              <DollarSign className="size-5 shrink-0" strokeWidth={2.5} />
              CHI PHÍ
            </h2>
            {members.length > 0 && expenses.length > 0 ? (
              <MemberMultiFilter
                members={members}
                selectedUserIds={payerFilterIds}
                onChange={setPayerFilterIds}
                label="Người trả"
              />
            ) : null}
          </div>
          {showBalanceBlock ? (
            <h2 className="brutal-heading text-lg leading-none sm:hidden">
              THANH TOÁN
            </h2>
          ) : null}
        </div>

        {payerFilterIds.length > 0 && expensesForList.length === 0 ? (
          <div className="brutal-card border-2 border-dashed border-gray-400 p-5 text-center">
            <p className="text-sm font-bold text-gray-600">
              Không có chi phí nào khớp bộ lọc người trả.
            </p>
          </div>
        ) : null}

        {expenses.length === 0 ? (
          <div className="brutal-card p-8 text-center">
            <DollarSign
              className="size-10 mx-auto mb-3 text-gray-400"
              strokeWidth={2.5}
            />
            <p className="brutal-heading text-lg text-gray-500">
              CHƯA CÓ CHI PHÍ
            </p>
            <p className="text-sm text-gray-400 font-bold mt-1">
              Thêm khoản chi đầu tiên để bắt đầu theo dõi
            </p>
          </div>
        ) : (
          expensesForList.map((expense) => (
            <ExpenseCard
              key={expense.id}
              expense={expense}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      {/* Balance summary — chỉ Splitwise */}
      {showBalanceBlock && (
        <BalanceSummary
          expenses={expenses}
          members={members}
          onSettled={fetchExpenses}
          hideMobileSectionTitle
        />
      )}
    </div>
  );
}
