import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { DropdownPill, GradientHeader, HeaderIconButton, Screen } from '@/components';
import { OPEN_STAGES, stageLabels, type Stage } from '@/features/deals/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { seesAllSales } from '@/features/sales/visibility';
import { monthOf } from '@/lib/month';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useSession } from '@/store/session';
import { makeStyles, spacing } from '@/theme';

import { DealsAnswer, ItemsAnswer, MonthAnswer } from '../components/Answers';
import { QuestionChips } from '../components/QuestionChips';
import { isOpenStage, isQuestion, monthOptions, questionSource, type Question, type Target } from '../logic';

const EVERYONE = 'all';
const ALL_STAGES = 'all';
const STAGE_OPTIONS: { value: Stage | typeof ALL_STAGES; label: string }[] = [
  { value: ALL_STAGES, label: 'All stages' },
  ...OPEN_STAGES.map((value) => ({ value, label: stageLabels[value] })),
];
const OWN_ONLY = 'The Owner shows sales numbers only to each person and the Leaders, so these are your own.';

export function AskScreen() {
  const styles = useStyles();
  const params = useLocalSearchParams<{ q?: string; person?: string; month?: string; stage?: string }>();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const now = useNow();
  const { members } = useMembers(org?.id ?? null);
  const [question, setQuestion] = useState<Question>(isQuestion(params.q) ? params.q : 'today');
  const [person, setPerson] = useState(params.person ?? EVERYONE);
  const [picked, setPicked] = useState<string | null>(params.month ?? null);
  const [stage, setStage] = useState<Stage | null>(isOpenStage(params.stage) ? params.stage : null);

  const people = useMemo(() => {
    const others = (members ?? []).filter((m) => m.uid !== uid).sort((a, b) => a.fullName.localeCompare(b.fullName));
    return [
      { value: EVERYONE, label: 'Everyone' },
      ...(uid ? [{ value: uid, label: 'Me' }] : []),
      ...others.map((m) => ({ value: m.uid, label: m.fullName })),
    ];
  }, [members, uid]);

  if (!org || !member || !uid) return null;

  const source = questionSource[question];
  const ownOnly = source !== 'items' && !seesAllSales(org, member.permission);
  const chosen = person === EVERYONE || (members && !members.some((m) => m.uid === person)) ? null : person;
  const thisMonth = monthOf(now, org.timeZone);
  const months = monthOptions(thisMonth);
  const month = months.find((m) => m.value === picked)?.value ?? thisMonth;
  const remember = (next: { q?: Question; person?: string; month?: string; stage?: string }) => router.setParams(next);
  const ask = (next: { person?: string; stage?: Stage }) =>
    router.push({ pathname: '/ask', params: { q: question, ...(chosen ? { person: chosen } : {}), ...(month === thisMonth ? {} : { month }), ...next } });
  const shared = {
    question,
    org,
    member,
    uid,
    members,
    person: ownOnly ? uid : chosen,
    month,
    stage,
    now,
    note: ownOnly ? OWN_ONLY : null,
    onOpen: (target: Target) => {
      if (target.kind === 'item') router.push({ pathname: '/item/[id]', params: { id: target.id } });
      else if (target.kind === 'deal') router.push({ pathname: '/deal/[id]', params: { id: target.id } });
      else if (target.kind === 'kpi') router.push({ pathname: '/kpi/[uid]', params: { uid: target.uid, month } });
      else if (target.kind === 'person') ask({ person: target.uid });
      else ask({ stage: target.stage });
    },
  };
  const key = [question, shared.person, month, stage].join('|');

  return (
    <Screen
      header={
        <GradientHeader
          title="Ask"
          subtitle="Tap a question for a quick answer"
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/')} />}
        />
      }
    >
      <QuestionChips
        value={question}
        onChange={(q) => {
          setQuestion(q);
          remember({ q });
        }}
      />
      <View style={styles.filters}>
        {ownOnly ? null : (
          <DropdownPill
            label="About"
            icon="person-outline"
            value={chosen ?? EVERYONE}
            options={people}
            active={chosen != null}
            onChange={(next) => {
              setPerson(next);
              remember({ person: next === EVERYONE ? undefined : next });
            }}
          />
        )}
        {source === 'month' ? (
          <DropdownPill
            label="Month"
            icon="event"
            value={month}
            options={months}
            active={month !== thisMonth}
            onChange={(next) => {
              setPicked(next === thisMonth ? null : next);
              remember({ month: next === thisMonth ? undefined : next });
            }}
          />
        ) : null}
        {question === 'deals' ? (
          <DropdownPill
            label="Stage"
            icon="view-column"
            value={stage ?? ALL_STAGES}
            options={STAGE_OPTIONS}
            active={stage != null}
            onChange={(next) => {
              setStage(next === ALL_STAGES ? null : next);
              remember({ stage: next === ALL_STAGES ? undefined : next });
            }}
          />
        ) : null}
      </View>
      {source === 'items' ? <ItemsAnswer key={key} {...shared} /> : null}
      {source === 'month' ? <MonthAnswer key={key} {...shared} /> : null}
      {source === 'deals' ? <DealsAnswer key={key} {...shared} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
}));
