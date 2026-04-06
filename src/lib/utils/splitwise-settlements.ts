import type {
  ExpenseWithSplits,
  TripMember,
  Profile,
} from "@/lib/types/database";

export type SplitwiseSettlement = {
  from: Profile;
  to: Profile;
  amount: number;
  splitIds: string[];
};

/**
 * Giống logic trong BalanceSummary: net balance từng người rồi gom nợ tối giản (debtor → creditor).
 */
export function computeSplitwiseSettlements(
  expenses: ExpenseWithSplits[],
  members: (TripMember & { profiles: Profile })[]
): SplitwiseSettlement[] {
  const profileMap = new Map<string, Profile>();
  for (const m of members) {
    profileMap.set(m.user_id, m.profiles);
  }

  const balances = new Map<string, number>();
  for (const m of members) {
    balances.set(m.user_id, 0);
  }

  const unsettledSplitsByDebtor = new Map<string, string[]>();

  for (const expense of expenses) {
    const payerId = expense.payer_id;
    const currentPayerBalance = balances.get(payerId) ?? 0;

    for (const split of expense.expense_splits) {
      if (split.is_settled) continue;

      const currentOwer = balances.get(split.user_id) ?? 0;
      balances.set(split.user_id, currentOwer - split.amount);
      balances.set(
        payerId,
        (balances.get(payerId) ?? currentPayerBalance) + split.amount
      );

      if (split.user_id !== payerId) {
        const existing = unsettledSplitsByDebtor.get(split.user_id) ?? [];
        existing.push(split.id);
        unsettledSplitsByDebtor.set(split.user_id, existing);
      }
    }
  }

  const debtors: { userId: string; amount: number }[] = [];
  const creditors: { userId: string; amount: number }[] = [];

  for (const [userId, balance] of balances) {
    if (balance < -0.5) {
      debtors.push({ userId, amount: -balance });
    } else if (balance > 0.5) {
      creditors.push({ userId, amount: balance });
    }
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const result: SplitwiseSettlement[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settleAmount = Math.min(debtor.amount, creditor.amount);

    if (settleAmount > 0.5) {
      const fromProfile = profileMap.get(debtor.userId);
      const toProfile = profileMap.get(creditor.userId);
      if (fromProfile && toProfile) {
        result.push({
          from: fromProfile,
          to: toProfile,
          amount: settleAmount,
          splitIds: unsettledSplitsByDebtor.get(debtor.userId) ?? [],
        });
      }
    }

    debtor.amount -= settleAmount;
    creditor.amount -= settleAmount;

    if (debtor.amount < 0.5) i++;
    if (creditor.amount < 0.5) j++;
  }

  return result;
}
