import { useMemo } from 'react';

import { limitText } from '@/components';
import { closedIn, OPEN_DEAL_LIMIT, type Stage } from '@/features/deals/logic';
import { useOpenDeals } from '@/features/deals/useDeals';
import { useItemsQuery } from '@/features/items/useItemsQuery';
import { dateKey, isCut, LIST_LIMITS } from '@/features/items/logic';
import { useKpis } from '@/features/kpi/useKpis';
import type { Member, Organisation } from '@/features/organisation/model';
import { usePendingDelete } from '@/store/pendingDelete';

import { answerDeals, answerItems, answerMonth, type Question, type Target } from '../logic';
import { AnswerCard } from './AnswerCard';

export type AnswerProps = {
  question: Question;
  org: Organisation;
  member: Member;
  uid: string;
  members: Member[] | null;
  person: string | null;
  month: string;
  stage: Stage | null;
  now: number;
  note?: string | null;
  onOpen: (target: Target) => void;
};

const NOTES: Partial<Record<Question, string>> = {
  busy: 'Counts work each person has accepted and not finished. Tap a person to see their items.',
};

export function ItemsAnswer({ question, org, uid, members, person, now, onOpen }: AnswerProps) {
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const { items, error } = useItemsQuery(org.id, uid, 'open', true);
  const kept = useMemo(() => items?.filter((i) => i.id !== pendingId) ?? null, [items, pendingId]);
  const answer = kept && members ? answerItems(question, { items: kept, members, myUid: uid, person, now, timeZone: org.timeZone }) : null;
  return <AnswerCard question={question} answer={answer} error={error} note={isCut(items, 'team', uid, LIST_LIMITS.open) ? limitText(LIST_LIMITS.open, 'open items') : person ? null : NOTES[question]} onOpen={onOpen} />;
}

export function MonthAnswer({ question, org, member, uid, members, person, month, now, note, onOpen }: AnswerProps) {
  const { data, error, personOf, thisMonth } = useKpis({ org, uid, member, month, now });
  const over = month < thisMonth;
  const meaning = over ? 'Fell short means one or more targets were not reached.' : 'Behind means below the target for this point of the month.';
  const answer =
    data && members
      ? answerMonth(question, {
          members,
          myUid: uid,
          person,
          month,
          over,
          currency: org.currency,
          closed: closedIn(data.closed, month, org.timeZone),
          kpis: members.flatMap((m) => {
            const found = personOf(m.uid);
            return found ? [{ uid: m.uid, overall: found.overall, revenueTarget: found.saved?.targets?.revenue ?? 0 }] : [];
          }),
        })
      : null;
  return <AnswerCard question={question} answer={answer} error={error} note={note ?? (question === 'behind' ? meaning : null)} onOpen={onOpen} />;
}

export function DealsAnswer({ question, org, uid, members, person, stage, now, note, onOpen }: AnswerProps) {
  const { deals, error } = useOpenDeals(org.id, person);
  const answer =
    deals && members ? answerDeals(question, { deals, members, myUid: uid, person, stage, today: dateKey(now, org.timeZone), currency: org.currency }) : null;
  return <AnswerCard question={question} answer={answer} error={error} note={deals && deals.length >= OPEN_DEAL_LIMIT ? limitText(OPEN_DEAL_LIMIT, 'deals in progress') : note} onOpen={onOpen} />;
}
