import {
  DEFAULT_LEDGER_CATEGORIES,
  LedgerCategoryConfig,
  Owner,
} from "@/types/finance";

interface ConceptRule {
  labelKeywords: string[]; // 사용자 설정 카테고리/구분 이름에 포함될 법한 단어
  textPatterns: RegExp; // 지출 내용/메모에 등장하는 가맹점·키워드
  ownerHint?: Owner;
}

const CONCEPT_RULES: ConceptRule[] = [
  {
    labelKeywords: ["통신", "핸드폰", "휴대폰", "인터넷"],
    textPatterns: /통신|SKT|KT|LG\s*U\+|유플러스|알뜰폰|인터넷|휴대폰|핸드폰|요금제|와이파이/i,
  },
  {
    labelKeywords: ["월세", "주거", "임대"],
    textPatterns: /월세|임대료|집세|보증금/,
  },
  {
    labelKeywords: ["관리비", "전기", "가스", "공과금", "수도"],
    textPatterns: /관리비|전기요금|전기세|한전|한국전력|도시가스|가스비|수도세|난방비|공과금|아파트아이/,
  },
  {
    labelKeywords: ["자동차할부", "할부", "차량", "주차"],
    textPatterns: /자동차할부|차량할부|캐피탈|오토할부|현대캐피탈|주차장|주차비|월주차/,
  },
  {
    labelKeywords: ["보험"],
    textPatterns: /보험|삼성화재|현대해상|DB손보|메리츠|KB손보|한화생명|교보생명|삼성생명|실비|자동차보험|아기보험|화재보험/i,
  },
  {
    labelKeywords: ["금융", "이자", "대출"],
    textPatterns: /이자|대출이자|원리금|수수료|연회비|금융/,
  },
  {
    labelKeywords: ["주유", "톨비", "차량"],
    textPatterns: /주유|기름|GS칼텍스|SK에너지|S-OIL|에쓰오일|현대오일|오일뱅크|알뜰주유|하이패스|톨게이트|톨비|도로공사|세차|정비|오토큐|블루핸즈|타이어|엔진오일/i,
  },
  {
    labelKeywords: ["대중교통", "교통"],
    textPatterns: /지하철|버스|티머니|교통카드|코레일|KTX|SRT|열차|기차|택시|카카오T|우버|대리운전|따릉이/i,
  },
  {
    labelKeywords: ["외식", "장보기", "식비", "식사", "카페"],
    textPatterns:
      /마트|이마트|코스트코|홈플러스|롯데마트|하나로마트|트레이더스|노브랜드|마켓컬리|쿠팡프레시|온누리|식자재|정육|과일|반찬|식당|음식점|배달의민족|배민|요기요|쿠팡이츠|치킨|피자|버거|맥도날드|롯데리아|김밥|국밥|고기|삼겹살|횟집|초밥|중국집|분식|카페|스타벅스|투썸|메가커피|컴포즈|빽다방|이디야|파리바게뜨|뚜레쥬르|빵집|베이커리|편의점|GS25|CU|세븐일레븐|이마트24|점심|저녁|외식|장보기/i,
  },
  {
    labelKeywords: ["생필품", "생활"],
    textPatterns:
      /다이소|올리브영|쿠팡|생활용품|세제|휴지|물티슈|샴푸|치약|화장품|기저귀|분유|세탁소|크린토피아|이케아|오늘의집|생필품/,
  },
  {
    labelKeywords: ["문화", "구독", "여가"],
    textPatterns:
      /CGV|롯데시네마|메가박스|영화|넷플릭스|유튜브|디즈니|티빙|웨이브|멜론|스포티파이|교보문고|알라딘|예스24|도서|책|공연|전시|뮤지컬|콘서트|놀이공원|에버랜드|롯데월드|아쿠아리움/i,
  },
  {
    labelKeywords: ["여행", "나들이"],
    textPatterns:
      /여행|호텔|리조트|펜션|숙소|에어비앤비|야놀자|여기어때|아고다|항공|대한항공|아시아나|제주항공|진에어|티웨이|렌터카|면세점|휴게소|캠핑/i,
  },
  {
    labelKeywords: ["선물", "섬김", "헌금", "기부"],
    textPatterns:
      /헌금|십일조|감사헌금|선교|기부|후원|선물|섬김|꽃집|플라워|기프티콘|카카오선물|케이크|상품권/,
  },
  {
    labelKeywords: ["경조사", "가족행사"],
    textPatterns: /경조사|축의금|부의금|조의금|화환|결혼식|장례식|돌잔치|명절|용돈드림|부모님|어버이날|추석|설날/,
  },
  {
    labelKeywords: ["교육", "운동", "병원", "의료", "건강"],
    textPatterns:
      /병원|의원|약국|치과|한의원|안과|피부과|이비인후과|소아과|산부인과|내과|정형외과|건강검진|진료|헬스|피트니스|필라테스|요가|수영|테니스|골프|배드민턴|학원|수강료|강의|인강|클래스|어린이집|유치원|교육/i,
  },
  {
    labelKeywords: ["진수용돈", "용돈"],
    textPatterns: /진수용돈|진수\s*용돈|진수\s*개인|진수\s*모임|진수\s*점심|진수\s*커피|개인용돈|용돈/,
    ownerHint: "jinsu",
  },
];

function tokenizeLabel(text: string): string[] {
  return (text || "")
    .split(/[\s·,()/_\-+]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 1);
}

export interface ClassificationResult {
  category: string;
  subCategory: string;
  owner: Owner;
  entryType: "actual" | "reimbursable";
  reimburseTarget?: number;
  settlementStatus?: "pending" | "settled";
  counterparty?: string;
  isFixed: boolean;
}

/**
 * 입력된 (category, subCategory)를 반드시 사용자의 기존 설정(categories) 안의 정확한 항목으로 강제 보정!
 * 절대로 새로운 카테고리나 구분을 생성하지 않습니다.
 */
export function clampToExistingTaxonomy(
  candidateCategory: string | undefined,
  candidateSubCategory: string | undefined,
  contextText: string,
  categoriesInput: LedgerCategoryConfig[]
): { category: string; subCategory: string } {
  const categories =
    categoriesInput && categoriesInput.length > 0
      ? categoriesInput
      : DEFAULT_LEDGER_CATEGORIES;

  const rawCat = (candidateCategory || "").trim();
  const rawSub = (candidateSubCategory || "").trim();

  // 1. 정확히 일치하는 (category, subCategory) 확인
  const exactCat = categories.find((c) => c.name === rawCat);
  if (exactCat) {
    const exactSub = exactCat.subCategories.find((s) => s.name === rawSub);
    if (exactSub) {
      return { category: exactCat.name, subCategory: exactSub.name };
    }
    // 카테고리는 일치하나 구분이 다를 경우: 해당 카테고리 안에서 가장 유사한 구분 선택
    const bestSubInCat = pickBestSubCategoryInList(
      [exactCat],
      `${rawSub} ${contextText}`
    );
    return bestSubInCat;
  }

  // 2. 전체 기존 카테고리/구분 중에서 점수 기반으로 가장 적합한 기존 항목 선택
  return pickBestSubCategoryInList(
    categories,
    `${rawCat} ${rawSub} ${contextText}`
  );
}

function pickBestSubCategoryInList(
  categories: LedgerCategoryConfig[],
  text: string
): { category: string; subCategory: string } {
  const lower = (text || "").toLowerCase();

  let bestCat = categories[0]?.name || "생활비";
  let bestSub = categories[0]?.subCategories[0]?.name || "기타";
  let bestScore = -1;

  for (const cat of categories) {
    const catTokens = tokenizeLabel(cat.name);
    for (const sub of cat.subCategories) {
      let score = 0;
      const subTokens = tokenizeLabel(sub.name);

      // A. 직접 문자열/토큰 매칭
      if (sub.name && lower.includes(sub.name.toLowerCase())) {
        score += 12;
      }
      for (const tok of subTokens) {
        if (tok.length >= 2 && lower.includes(tok)) {
          score += 6;
        }
      }
      for (const tok of catTokens) {
        if (tok.length >= 2 && lower.includes(tok)) {
          score += 3;
        }
      }

      // B. 한국어 가맹점/개념 사전 매칭
      const combinedLabel = `${cat.name} ${sub.name}`.toLowerCase();
      for (const rule of CONCEPT_RULES) {
        if (!rule.textPatterns.test(text)) continue;
        const labelMatches = rule.labelKeywords.some((kw) =>
          combinedLabel.includes(kw.toLowerCase())
        );
        if (labelMatches) {
          score += 10;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestCat = cat.name;
        bestSub = sub.name;
      }
    }
  }

  // 아무 키워드도 안 걸렸을 때는 '생활비' 첫 구분(또는 첫 카테고리 첫 구분)을 기본값으로
  if (bestScore <= 0) {
    const livingCat =
      categories.find((c) => c.name.includes("생활비")) || categories[0];
    return {
      category: livingCat.name,
      subCategory: livingCat.subCategories[0]?.name || "기타",
    };
  }

  return { category: bestCat, subCategory: bestSub };
}

/**
 * 열 위치(B·D열)와 무관하게 텍스트(내용+메모+힌트)만으로
 * 사용자의 기존 설정 카테고리/구분 안에서 자동 분류합니다.
 */
export function classifyExpenseSmart(
  params: {
    description: string;
    memo?: string;
    rawOwner?: string;
    extraHints?: string;
    paidAmount: number;
  },
  categoriesInput: LedgerCategoryConfig[]
): ClassificationResult {
  const categories =
    categoriesInput && categoriesInput.length > 0
      ? categoriesInput
      : DEFAULT_LEDGER_CATEGORIES;

  const combined = `${params.description || ""} ${params.memo || ""} ${
    params.extraHints || ""
  }`.trim();

  // 1. 기존 카테고리/구분 안에서 최적 매칭
  const matched = pickBestSubCategoryInList(categories, combined);

  // 2. 명의(결제자) 추정
  let owner: Owner = "shared";
  const ownerText = `${params.rawOwner || ""} ${combined}`;
  if (/은영|아내|와이프/.test(ownerText)) {
    owner = "eunyoung";
  } else if (
    /진수|남편/.test(ownerText) ||
    matched.category.includes("진수")
  ) {
    owner = "jinsu";
  }

  // 3. 대납·정산 여부 추정
  const isReimbursable = /대납|정산|출장|경비청구|더치|N빵|모임총무|선결제/.test(
    combined
  );

  return {
    category: matched.category,
    subCategory: matched.subCategory,
    owner,
    entryType: isReimbursable ? "reimbursable" : "actual",
    ...(isReimbursable
      ? {
          reimburseTarget: Math.max(0, Number(params.paidAmount) || 0),
          settlementStatus: /완료/.test(combined) ? "settled" : "pending",
          counterparty: /회사|출장/.test(combined) ? "회사" : "정산대상",
        }
      : {}),
    isFixed: matched.category.includes("고정"),
  };
}
