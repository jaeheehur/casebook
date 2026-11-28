import type { CheckpointId } from './types';

export const ROUTINE_START_DATE = '2026-11-30';

export type CheckpointRule = {
  id: CheckpointId;
  offset: number;
  weekday: string;
  /** Short stage name shown to the user, e.g. '사실 정리'. */
  title: string;
  emoji: string;
  /** `id` is the stored key (cycle.checks['D4.<id>']); `label` is what the user reads. */
  tasks: { id: string; label: string }[];
};

export const CHECKPOINTS: CheckpointRule[] = [
  {
    id: 'D1',
    offset: 0,
    weekday: '월',
    title: '시작하기',
    emoji: '🌱',
    tasks: [
      { id: '자료 훑기', label: '자료 가볍게 훑어보기' },
      { id: '사건 3줄 요약', label: '어떤 사건인지 3줄로 요약하기' },
    ],
  },
  {
    id: 'D4',
    offset: 3,
    weekday: '목',
    title: '사실 정리',
    emoji: '🔍',
    tasks: [
      { id: '타임라인', label: '일어난 일을 날짜 순서대로 정리하기' },
      { id: '두 기업의 상황', label: '두 회사가 그때 어떤 상황이었는지 적기' },
      { id: '쟁점', label: '무엇을 두고 다투는지 적기' },
      { id: '1차 자료 1개', label: '판결문·공시 같은 원문 자료 1개 읽기' },
    ],
  },
  {
    id: 'D7',
    offset: 6,
    weekday: '일',
    title: '초안 쓰기',
    emoji: '✏️',
    tasks: [
      { id: '1~6단계 초안', label: '6개 목차대로 초안 끝까지 써보기' },
      { id: '숫자 가정 표시', label: '어림잡은 숫자에 "추정"이라고 표시하기' },
    ],
  },
  {
    id: 'D10',
    offset: 9,
    weekday: '수',
    title: '다듬기',
    emoji: '🧶',
    tasks: [
      { id: '숫자의 근거', label: '숫자마다 어디서 나왔는지 적기' },
      { id: '반론 1개', label: '내 결론에 반대 의견 하나 적고 답하기' },
      { id: '결과 대조 또는 다음 수 예측', label: '실제 결과와 비교하거나 다음 전개 예상하기' },
    ],
  },
  {
    id: 'D14',
    offset: 13,
    weekday: '일',
    title: '완성',
    emoji: '🎀',
    tasks: [
      { id: '완성본', label: '글 완성하기' },
      { id: '진행 로그 기록', label: '이번 2주 어땠는지 기록하기' },
      { id: '다음 주제 고르기', label: '다음에 쓸 주제 고르기' },
    ],
  },
];

/** 'D4' -> '4일째' (counted from the Monday the topic starts). */
export function checkpointDayLabel(cp: { offset: number }): string {
  return `${cp.offset + 1}일째`;
}

export const ANALYSIS_STEPS = [
  { id: '1', label: '사건 개요' },
  { id: '2', label: '두 기업의 상황' },
  { id: '3', label: '공격 측의 동기' },
  { id: '4', label: '방어 측의 수성 전략' },
  { id: '5', label: '시나리오와 손익' },
  { id: '6', label: '인사이트' },
] as const;

export const DEPTH_CHECKLIST = [
  {
    id: '1차자료',
    label: '원문 자료(판결문, 공시, 특허 원문 등)를 하나 이상 읽었어요',
  },
  {
    id: '반론',
    label: '내 결론에 반대 의견을 하나 적고 답했어요',
  },
  {
    id: '숫자추정',
    label: '숫자를 하나 이상 직접 어림잡고 근거를 적었어요',
  },
  {
    id: '그래서뭐',
    label: '"그래서 뭐가 중요한데?"에 한 문장으로 답할 수 있어요',
  },
  {
    id: '경영진입장',
    label: '"내가 그 회사 사장이라면 왜 이랬을까"를 양쪽 회사 모두 한 문단씩 썼어요',
  },
] as const;

export const MOTIVE_TYPES = [
  '진입 저지',
  '고객 압박',
  '협상 지렛대',
  '수익화',
  '맞대응',
  '경고',
  '대내외 메시지',
] as const;

export const DEFENSE_TYPES = [
  '무효 공격',
  '회피 설계',
  '맞소송',
  '안방 싸움',
  '시간 끌기',
  '고객 안심시키기',
  '합의',
] as const;

export const RESOURCE_SHORTCUTS = [
  { name: 'KIPRIS', desc: '국내 특허 원문', url: 'https://www.kipris.or.kr' },
  { name: 'DART', desc: '회사 사업보고서', url: 'https://dart.fss.or.kr' },
  { name: '대법원 판결서', desc: '판결문', url: 'https://portal.scourt.go.kr' },
  { name: 'USITC EDIS', desc: '미국 무역위 사건', url: 'https://edis.usitc.gov' },
  { name: 'Google Patents', desc: '해외 특허', url: 'https://patents.google.com' },
] as const;
