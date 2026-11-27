import type { CheckpointId } from './types';

export const ROUTINE_START_DATE = '2026-11-30';

export type CheckpointRule = {
  id: CheckpointId;
  offset: number;
  weekday: string;
  title: string;
  copyText: string;
  tasks: string[];
};

export const CHECKPOINTS: CheckpointRule[] = [
  {
    id: 'D1',
    offset: 0,
    weekday: '월',
    title: '킥오프',
    copyText: '깊이노트 D1',
    tasks: ['자료 훑기', '사건 3줄 요약'],
  },
  {
    id: 'D4',
    offset: 3,
    weekday: '목',
    title: '사실관계',
    copyText: '깊이노트 D4',
    tasks: ['타임라인', '두 기업의 상황', '쟁점', '1차 자료 1개'],
  },
  {
    id: 'D7',
    offset: 6,
    weekday: '일',
    title: '초안',
    copyText: '깊이노트 D7',
    tasks: ['1~6단계 초안', '숫자 가정 표시'],
  },
  {
    id: 'D10',
    offset: 9,
    weekday: '수',
    title: '다듬기',
    copyText: '깊이노트 D10',
    tasks: ['숫자의 근거', '반론 1개', '결과 대조 또는 다음 수 예측'],
  },
  {
    id: 'D14',
    offset: 13,
    weekday: '일',
    title: '완성',
    copyText: '깊이노트 D14',
    tasks: ['완성본', '진행 로그 기록', '다음 주제 고르기'],
  },
];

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
    label: '1차 자료(판결문, 심결문, ITC 공고, 공시, 특허 원문)를 하나 이상 읽었다',
  },
  {
    id: '반론',
    label: '내 결론에 대한 반론을 하나 적고 답했다',
  },
  {
    id: '숫자추정',
    label: '숫자를 하나 이상 직접 추정하고 근거를 적었다',
  },
  {
    id: '그래서뭐',
    label: '"그래서 뭐?"에 한 문장으로 답할 수 있다',
  },
  {
    id: '경영진입장',
    label: '공격 측과 방어 측 각각의 입장에서 "내가 그 회사 경영진이라면 왜 이렇게 했을까"를 한 문단씩 썼다',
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
  { name: 'KIPRIS', desc: '특허 원문', url: 'https://www.kipris.or.kr' },
  { name: 'DART', desc: '사업보고서', url: 'https://dart.fss.or.kr' },
  { name: '대법원 판결서', desc: '판결문 열람', url: 'https://portal.scourt.go.kr' },
  { name: 'USITC EDIS', desc: 'ITC 사건', url: 'https://edis.usitc.gov' },
  { name: 'Google Patents', desc: '해외 특허', url: 'https://patents.google.com' },
] as const;
