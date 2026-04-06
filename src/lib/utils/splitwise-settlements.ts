import type {
  ExpenseWithSplits,
  TripMember,
  Profile,
} from "@/lib/types/database";

export type SplitwiseSettlement = {
  from: Profile;
  to: Profile;
  /** auth.users id — người trả tiền (người nợ trong cặp này) */
  fromUserId: string;
  /** auth.users id — người nhận (người đã chi bill tương ứng) */
  toUserId: string;
  amount: number;
  /** Mọi expense_split (chưa settle) của cặp hai người (cả hai chiều), khi xác nhận thanh toán thì gỡ hết quan hệ giữa họ */
  splitIds: string[];
};

/** Chi tiết từng bill trong một khoản “ai trả ai” (sau bù trừ hai chiều). */
export type SettlementBreakdownLine = {
  splitId: string;
  expenseId: string;
  title: string;
  amount: number;
  /**
   * true: fromUserId nợ toUserId (được cộng vào khoản phải trả);
   * false: toUserId nợ fromUserId, dùng để bù trừ trong cặp.
   */
  isForward: boolean;
};

export function getSettlementBreakdown(
  settlement: Pick<
    SplitwiseSettlement,
    "fromUserId" | "toUserId" | "splitIds"
  >,
  expenses: ExpenseWithSplits[]
): SettlementBreakdownLine[] {
  const splitIdToPair = new Map<
    string,
    { expense: ExpenseWithSplits; split: ExpenseWithSplits["expense_splits"][number]
  }
  >();
  for (const expense of expenses) {
    for (const split of expense.expense_splits) {
      splitIdToPair.set(split.id, { expense, split });
    }
  }

  const lines: SettlementBreakdownLine[] = [];
  for (const sid of settlement.splitIds) {
    const pair = splitIdToPair.get(sid);
    if (!pair || pair.split.is_settled) continue;
    const { expense, split } = pair;
    const forward =
      split.user_id === settlement.fromUserId &&
      expense.payer_id === settlement.toUserId;
    const reverse =
      split.user_id === settlement.toUserId &&
      expense.payer_id === settlement.fromUserId;
    if (forward) {
      lines.push({
        splitId: split.id,
        expenseId: expense.id,
        title: expense.title,
        amount: split.amount,
        isForward: true,
      });
    } else if (reverse) {
      lines.push({
        splitId: split.id,
        expenseId: expense.id,
        title: expense.title,
        amount: split.amount,
        isForward: false,
      });
    }
  }

  lines.sort((a, b) => {
    if (a.isForward !== b.isForward) return a.isForward ? -1 : 1;
    return b.amount - a.amount;
  });
  return lines;
}

export type MemberNetBalance = {
  userId: string;
  profile: Profile;
  /** >0: đang được nợ ròng; <0: đang nợ ròng */
  balance: number;
};

const EPS = 0.5;

const PAIR_SEP = "\0";

function pairKey(debtorId: string, creditorId: string) {
  return `${debtorId}${PAIR_SEP}${creditorId}`;
}

function parsePairKey(k: string): [string, string] {
  const i = k.indexOf(PAIR_SEP);
  if (i < 0) return ["", ""];
  return [k.slice(0, i), k.slice(i + PAIR_SEP.length)];
}

function orderedPairForLookup(a: string, b: string): readonly [string, string] {
  return a < b ? ([a, b] as const) : ([b, a] as const);
}

/**
 * Số dư ròng từng thành viên (chỉ phần chia chưa đánh dấu đã thanh toán).
 */
export function computeMemberNetBalances(
  expenses: ExpenseWithSplits[],
  members: (TripMember & { profiles: Profile })[]
): MemberNetBalance[] {
  const balances = new Map<string, number>();
  for (const m of members) {
    balances.set(m.user_id, 0);
  }

  for (const expense of expenses) {
    const payerId = expense.payer_id;
    for (const split of expense.expense_splits) {
      if (split.is_settled) continue;
      balances.set(
        split.user_id,
        (balances.get(split.user_id) ?? 0) - split.amount
      );
      balances.set(payerId, (balances.get(payerId) ?? 0) + split.amount);
    }
  }

  return members
    .map((m) => ({
      userId: m.user_id,
      profile: m.profiles,
      balance: balances.get(m.user_id) ?? 0,
    }))
    .filter((row) => Math.abs(row.balance) > EPS)
    .sort((a, b) => b.balance - a.balance);
}

/**
 * Ai trả ai: cộng theo từng cặp hướng (người nợ → người đã trả bill), rồi
 * **bù trừ hai chiều trong cùng một cặp người** (vd. Nam→Hisam và Hisam→Nam → một dòng ròng).
 * Không gộp nợ qua người thứ ba.
 */
export function computeSplitwiseSettlements(
  expenses: ExpenseWithSplits[],
  members: (TripMember & { profiles: Profile })[]
): SplitwiseSettlement[] {
  const profileMap = new Map<string, Profile>();
  for (const m of members) {
    profileMap.set(m.user_id, m.profiles);
  }

  const pairMap = new Map<string, { amount: number; splitIds: string[] }>();

  for (const expense of expenses) {
    const payerId = expense.payer_id;
    for (const split of expense.expense_splits) {
      if (split.is_settled) continue;
      /* Phần người trả tự gánh — không tạo quan hệ "trả cho" ai trong cặp nợ */
      if (split.user_id === payerId) continue;

      const k = pairKey(split.user_id, payerId);
      const cur = pairMap.get(k) ?? { amount: 0, splitIds: [] };
      cur.amount += split.amount;
      cur.splitIds.push(split.id);
      pairMap.set(k, cur);
    }
  }

  const undirectedSeen = new Set<string>();
  const result: SplitwiseSettlement[] = [];

  for (const k of pairMap.keys()) {
    const [d, c] = parsePairKey(k);
    if (!d || !c) continue;
    const [x, y] = orderedPairForLookup(d, c);
    const undirectedKey = pairKey(x, y);
    if (undirectedSeen.has(undirectedKey)) continue;
    undirectedSeen.add(undirectedKey);

    const xy = pairMap.get(pairKey(x, y));
    const yx = pairMap.get(pairKey(y, x));
    const amtXY = xy?.amount ?? 0;
    const amtYX = yx?.amount ?? 0;
    const idsXY = xy?.splitIds ?? [];
    const idsYX = yx?.splitIds ?? [];
    const net = amtXY - amtYX;

    if (Math.abs(net) <= EPS) continue;

    const allSplitIds = [...idsXY, ...idsYX];

    if (net > EPS) {
      const fromProfile = profileMap.get(x);
      const toProfile = profileMap.get(y);
      if (!fromProfile || !toProfile) continue;
      result.push({
        from: fromProfile,
        to: toProfile,
        fromUserId: x,
        toUserId: y,
        amount: net,
        splitIds: allSplitIds,
      });
    } else {
      const fromProfile = profileMap.get(y);
      const toProfile = profileMap.get(x);
      if (!fromProfile || !toProfile) continue;
      result.push({
        from: fromProfile,
        to: toProfile,
        fromUserId: y,
        toUserId: x,
        amount: -net,
        splitIds: allSplitIds,
      });
    }
  }

  result.sort((a, b) => b.amount - a.amount);
  return result;
}
