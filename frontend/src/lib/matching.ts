import type { ExclusionRule } from '../types';
import { SafeError } from './errors';

export function solveAssignments(
  participantIds: string[],
  exclusions: ExclusionRule[],
): Record<string, string> {
  const uniqueIds = Array.from(new Set(participantIds));
  if (uniqueIds.length < 3) {
    throw new SafeError(
      'NOT_ENOUGH_PARTICIPANTS',
      'At least three guests are needed before the Secret Santa circle can be woven.',
      { status: 409 },
    );
  }

  const blocked = new Map<string, Set<string>>();
  for (const id of uniqueIds) {
    blocked.set(id, new Set([id]));
  }
  for (const rule of exclusions) {
    const set = blocked.get(rule.giverId);
    if (set && blocked.has(rule.receiverId)) {
      set.add(rule.receiverId);
    }
  }

  const candidates = new Map<string, string[]>();
  for (const id of uniqueIds) {
    const blockedSet = blocked.get(id)!;
    const allowed = uniqueIds.filter((candidate) => !blockedSet.has(candidate));
    if (allowed.length === 0) {
      throw new SafeError(
        'IMPOSSIBLE_EXCLUSIONS',
        'Those restrictions leave at least one guest without anyone to gift. Adjust an exclusion and try again.',
        { status: 409 },
      );
    }
    // Fisher-Yates shuffle for fair randomization.
    for (let i = allowed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allowed[i], allowed[j]] = [allowed[j], allowed[i]];
    }
    candidates.set(id, allowed);
  }

  // Most-constrained-first ordering.
  const order = [...uniqueIds].sort(
    (a, b) => candidates.get(a)!.length - candidates.get(b)!.length,
  );

  const assignment: Record<string, string> = {};
  const used = new Set<string>();

  const backtrack = (idx: number): boolean => {
    if (idx === order.length) return true;
    const giver = order[idx];
    for (const receiver of candidates.get(giver)!) {
      if (used.has(receiver)) continue;
      assignment[giver] = receiver;
      used.add(receiver);
      if (backtrack(idx + 1)) return true;
      delete assignment[giver];
      used.delete(receiver);
    }
    return false;
  };

  if (!backtrack(0)) {
    throw new SafeError(
      'IMPOSSIBLE_EXCLUSIONS',
      'No valid Secret Santa circle exists with the current exclusions. Relax one or more rules and try again.',
      { status: 409 },
    );
  }

  return assignment;
}
