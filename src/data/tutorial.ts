import portrait from "@/assets/suspect-j-portrait.jpg";

// Public training script, not a scored case or a source of private case solutions.
export const TUTORIAL = {
  id: "case0", title: "닫힌 서재", img: portrait,
  summary: "저택의 서재에서 주인이 숨진 채 발견됐다. 마지막으로 문을 잠근 관리인의 진술과 출입 기록을 대조하라.",
  suspect: "오성훈", question: "밤 9시 이후 서재에 들어간 적이 있습니까?",
  answer: "아니요. 9시에 서재 문을 잠그고 바로 관리실로 돌아갔습니다. 그 뒤로는 서재에 가지 않았습니다.",
  record: "21:00 이후 관리실에 머물렀다고 진술함.",
  evidence: "전자 잠금장치 기록: 21:12 관리인 카드로 서재 문이 열림.",
};

export const TUTORIAL_GUIDES = {
  record: { title: "사건 조서", label: "사건 조서", cta: "개요와 기록을 읽은 뒤 다음 설명을 누르세요.", description: "사건 개요와 확보된 기록을 먼저 확인하세요. 용의자의 말과 비교할 근거가 됩니다." },
  sound: { title: "소리 전환", label: "소리", cta: "상단 스피커를 눌러 켜거나 끄세요.", description: "상단 스피커를 누르면 효과음과 음성을 함께 켜거나 끌 수 있습니다." },
  suspect: { title: "용의자 선택", label: "용의자", cta: "사진을 누르면 심문이 열립니다.", description: "사진을 누르면 해당 용의자의 조서와 질문 목록이 열립니다." },
  question: { title: "질문 선택", label: "질문", cta: "아래 질문을 누르세요.", description: "질문을 누르면 답변이 심문 기록에 추가됩니다. 본 사건에서는 용의자마다 질문 횟수가 제한됩니다." },
  answer: { title: "답변 선택", label: "답변", cta: "의심스러운 답변 문장을 누르세요.", description: "답변에서 의심스러운 문장을 선택하세요. 이 사건에서는 출입 기록과 돌아간 시각을 비교해 보세요." },
  exclude: { title: "거짓 제외", label: "거짓 제외", cta: "거짓 제외를 눌러 보세요.", description: "거짓이 아니라고 생각하는 문장을 개인적으로 제외할 수 있습니다. 제외 해제로 언제든 되돌릴 수 있고 점수에는 영향을 주지 않습니다." },
  flag: { title: "거짓말 지목", label: "거짓말 지목", cta: "너 이거 거짓말이지?를 누르세요.", description: "선택한 문장을 거짓말로 지목합니다. 본 사건에서는 맞히면 단서와 조서가 갱신되고, 틀리면 검거율이 낮아집니다." },
  notes: { title: "수사수첩", label: "수사수첩", cta: "수사수첩을 눌러 단서를 적으세요.", description: "발견한 단서와 추론을 적어두세요. 본 사건에서는 메모가 저장되고 보고서 작성 중에도 볼 수 있습니다." },
  report: { title: "보고서 작성", label: "보고서", cta: "보고서 작성을 누르세요.", description: "한 명을 지목하고 동기·흉기·수법을 정리해 제출하세요. 지금은 점수와 해금에 영향을 주지 않는 연습입니다." },
  submit: { title: "보고서 제출", label: "제출", cta: "연습 보고서 제출을 누르세요.", description: "본 사건의 제출은 수사를 종료합니다. 근거를 충분히 모으고 조서와 메모를 다시 확인하세요." },
} as const;
export type TutorialControl = keyof typeof TUTORIAL_GUIDES;

// Guidance is shown before the button is pressed, in this order.
export const TUTORIAL_STEPS: TutorialControl[] = ["record", "sound", "suspect", "question", "answer", "exclude", "flag", "notes", "report", "submit"];
