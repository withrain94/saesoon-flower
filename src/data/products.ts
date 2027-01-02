import type { ProductCategoryId } from "@/types/reservation";

/**
 * 상품 데이터 (금액·사진·순위). 화면에 보이는 이름·설명 문구는 언어별 파일(src/i18n/ko.ts 등)의
 * categories / products 에 있다 — 상품을 추가하면 타입 오류가 각 언어 파일의 빠진 곳을 알려준다.
 */
export type Product = {
  /** 고유 id — 예: "bouquet-60000" (금액이 같은 꽃다발·꽃바구니를 구분) */
  id: string;
  category: ProductCategoryId;
  price: number;
  /** 카테고리 안 인기 순위 */
  rank?: number;
  /** 대표 사진 인덱스 */
  cover: number;
  images: string[];
  /**
   * 금액 중 과세 부분 (원) — 꽃은 면세, 함께 든 초콜릿·인형은 과세(2026-11-24 사용자 결정, 토스 부분과세).
   * 없으면 0 (전부 면세). 단품 금액 기준: 해피히포 1,500 · 페레로로쉐 3,000 · 치이카와 인형 8,000
   */
  taxableAmount?: number;
  /** 품절 — 목록엔 그대로 보이고 "품절" 표시, 수량을 못 늘림, 서버도 거절 (2026-12-23 사용자 요청: 포인세티아) */
  soldOut?: boolean;
  /**
   * 눈에 띄게 붙이는 표시 (2027-01-03 사용자 요청: 종류마다 추천 상품에 추천·베스트) — best = 👑 BEST(인기 순위 1위), pick = 👍 추천.
   * 상품 제목 위와 옆 사진 위에 보임. 문구는 언어 파일 productOption.highlight
   */
  highlight?: "best" | "pick";
  /**
   * 상품 제목 위 딱지 (2027-01-03 사용자 요청) — 문구는 언어 파일 productOption.sticker
   *  freeDelivery = 빨간 "🚚 전주 전지역 무료배송!"(화분 10만원 서양난 — 무료배송 기준 전주 전 지역 10만원 이상과 맞는 상품에만)
   *  easyGift = 연한 분홍 "💝 부담 없는 선물"(화분 4만원 호접난 바구니 2개)
   */
  sticker?: "freeDelivery" | "easyGift";
};

export type ProductCategory = {
  id: ProductCategoryId;
  /** 첫 화면 입구 카드 사진 */
  thumbnail: string;
  /** 신청서에서 "원하는 색감"을 고르는 상품인지 */
  colorChoice: boolean;
  /** 상품이 하나뿐인 종류 — 사진을 먼저 크게 보여주는 화면 (호접난) */
  featured: boolean;
  /** 가장 낮은 금액 (원) */
  startingPrice: number;
  products: Product[];
  /**
   * 기간 한정 종류 — 받는 날이 이 날짜(포함)까지인 예약만 되고, 이 날짜가 지나면(한국 시각) 탭·입구 카드가 사라짐.
   * 규칙은 lib/salePeriod.ts. 없으면 연중 판매
   */
  lastDate?: string;
  /** 졸업시즌 등 최소 금액 규칙(minPricePeriods)에서 빠지는 종류 */
  minPriceExempt?: boolean;
  /**
   * 사진이 세로로 긴 종류(화분 — 꽃대가 높음) — 상품 옆 작은 사진을 세로 3:4 칸으로, 첫 화면 입구 카드는 잘리지 않게 전체를 보여줌
   * (2027-01-03 사용자 요청: 화분 탭에서 상품이 잘려 보임)
   */
  tallPhotos?: boolean;
  /**
   * 손님 화면에서 뺀 종류 — 탭·입구 카드·네이버 버튼에 안 나오고 서버도 새 예약을 거절.
   * 상품 정보는 남겨 두어 지난 예약의 이름·관리자·노션은 그대로 (2026-12-28 사용자 요청: 크리스마스 식물트리 탭 없앰)
   */
  hidden?: boolean;
};

type CategoryInfo<C extends ProductCategoryId> = Omit<ProductCategory, "id" | "products" | "startingPrice"> & {
  id: C;
};

/** public/flowers/ 안의 파일명 목록 → 경로 */
const photos = (files: string[]) => files.map((file) => `/flowers/${file}`);

const range = (prefix: string, count: number, ext = "jpg") =>
  Array.from({ length: count }, (_, i) => `${prefix}-${String(i + 1).padStart(2, "0")}.${ext}`);

type ProductSeed<P extends number> = Omit<Product, "id" | "category" | "price"> & { price: P };

/** "○○원부터" 금액 — 품절 상품은 빼고 (전부 품절이면 전체에서) */
function lowestPrice(seeds: { price: number; soldOut?: boolean }[]) {
  const onSale = seeds.filter((seed) => !seed.soldOut);
  return Math.min(...(onSale.length > 0 ? onSale : seeds).map((seed) => seed.price));
}

/** id를 "종류-금액" 글자 그대로의 타입으로 만들어, 언어 파일에서 빠진 상품 문구를 타입 오류로 잡음 */
function defineCategory<const C extends ProductCategoryId, const P extends number>(
  info: CategoryInfo<C>,
  seeds: ProductSeed<P>[],
) {
  return {
    ...info,
    startingPrice: lowestPrice(seeds),
    products: seeds.map((seed) => ({
      ...seed,
      id: `${info.id}-${seed.price}` as `${C}-${P}`,
      category: info.id,
    })),
  } satisfies ProductCategory;
}

const bouquet = defineCategory(
  {
    id: "bouquet",
    thumbnail: "/flowers/bouquet-100000-16.jpg",
    colorChoice: true,
    featured: false,
  },
  [
    {
      price: 50000,
      cover: 0,
      images: photos([
        "bouquet-50000-15.jpg",
        "bouquet-50000-14.jpg",
        "bouquet-50000-13.jpg",
        "bouquet-50000-01.jpg",
        "bouquet-50000-05.jpg",
        "bouquet-50000-03.jpg",
        "bouquet-50000-07.jpg",
        "bouquet-50000-17.jpg",
      ]),
    },
    {
      price: 60000,
      rank: 2,
      cover: 0,
      images: photos([
        "bouquet-60000-18.jpg",
        "bouquet-60000-03.jpg",
        "bouquet-60000-01.jpg",
        "bouquet-60000-14.jpg",
        "bouquet-60000-09.jpg",
        "bouquet-60000-12.jpg",
        "bouquet-60000-10.jpg",
      ]),
    },
    {
      price: 70000,
      rank: 5,
      cover: 1,
      images: photos([
        "bouquet-70000-01.jpg",
        "bouquet-70000-02.jpg",
        "bouquet-70000-03.jpg",
        "bouquet-70000-04.jpg",
        "bouquet-70000-05.jpg",
        "bouquet-70000-06.jpg",
        "bouquet-70000-10.jpg",
        "bouquet-70000-11.jpg",
      ]),
    },
    {
      price: 80000,
      rank: 1,
      highlight: "best",
      cover: 2,
      images: photos([
        "bouquet-80000-01.jpg",
        "bouquet-80000-03.jpg",
        "bouquet-80000-04.jpg",
        "bouquet-80000-05.jpg",
        "bouquet-80000-06.jpg",
        "bouquet-80000-20.jpg",
        "bouquet-80000-17.jpg",
        "bouquet-80000-19.jpg",
      ]),
    },
    {
      price: 90000,
      cover: 2,
      images: photos([
        "bouquet-90000-01.jpg",
        "bouquet-90000-02.jpg",
        "bouquet-90000-03.jpg",
        "bouquet-90000-04.jpg",
        "bouquet-90000-05.jpg",
        "bouquet-90000-09.jpg",
        "bouquet-90000-10.jpg",
        "bouquet-90000-11.jpg",
      ]),
    },
    {
      price: 100000,
      rank: 3,
      highlight: "pick",
      cover: 0,
      images: photos([
        "bouquet-100000-01.jpg",
        "bouquet-100000-02.jpg",
        "bouquet-100000-04.jpg",
        "bouquet-100000-08.jpg",
        "bouquet-100000-17.jpg",
        "bouquet-100000-16.jpg",
        "bouquet-100000-10.jpg",
        "bouquet-100000-13.jpg",
      ]),
    },
    {
      price: 150000,
      rank: 4,
      cover: 4,
      images: photos([
        "bouquet-150000-01.jpg",
        "bouquet-150000-02.jpg",
        "bouquet-150000-03.jpg",
        "bouquet-150000-04.jpg",
        "bouquet-150000-06.jpg",
        "bouquet-150000-07.jpg",
        "bouquet-150000-05.jpg",
        "bouquet-150000-08.jpg",
      ]),
    },
    {
      price: 200000,
      cover: 1,
      images: photos([
        "bouquet-200000-01.jpg",
        "bouquet-200000-02.jpg",
        "bouquet-200000-03.jpg",
        "bouquet-200000-05.jpg",
        "bouquet-200000-06.jpg",
        "bouquet-200000-04.jpg",
      ]),
    },
    {
      price: 300000,
      cover: 0,
      images: photos([
        "bouquet-300000-03.jpg",
        "bouquet-300000-02.jpg",
        "bouquet-300000-01.jpg",
      ]),
    },
  ],
);

const basket = defineCategory(
  {
    id: "basket",
    thumbnail: "/flowers/basket-150000-02.jpg",
    colorChoice: true,
    featured: false,
  },
  [
    {
      price: 70000,
      rank: 4,
      cover: 1,
      images: photos([
        "basket-70000-01.jpg",
        "basket-70000-02.jpg",
        "basket-70000-03.jpg",
        "basket-70000-04.jpg",
        "basket-70000-05.jpg",
        "basket-70000-06.jpg",
        "basket-70000-08.jpg",
        "basket-70000-11.jpg",
      ]),
    },
    {
      price: 80000,
      rank: 3,
      cover: 0,
      images: photos([
        "basket-80000-27.jpg",
        "basket-80000-28.jpg",
        "basket-80000-29.jpg",
        "basket-80000-30.jpg",
        "basket-80000-31.jpg",
        "basket-80000-32.jpg",
        "basket-80000-33.jpg",
        "basket-80000-34.jpg",
      ]),
    },
    {
      price: 100000,
      rank: 1,
      highlight: "best",
      cover: 0,
      images: photos([
        "basket-80000-26.jpg",
        "basket-100000-01.jpg",
        "basket-100000-03.jpg",
        "basket-100000-37.jpg",
        "basket-100000-38.jpg",
        "basket-100000-36.jpg",
      ]),
    },
    {
      price: 150000,
      rank: 2,
      highlight: "pick",
      cover: 0,
      images: photos([
        "basket-150000-01.jpg",
        "basket-150000-02.jpg",
        "basket-150000-03.jpg",
        "basket-150000-04.jpg",
        "basket-150000-05.jpg",
        "basket-100000-02.jpg",
        "basket-150000-12.jpg",
        "basket-150000-13.jpg",
      ]),
    },
    {
      price: 200000,
      cover: 0,
      images: photos(range("basket-200000", 6)),
    },
    {
      price: 300000,
      cover: 0,
      images: photos(range("basket-300000", 7)),
    },
  ],
);

const orchid = defineCategory(
  {
    id: "orchid",
    thumbnail: "/flowers/orchid-120000-01.jpg",
    colorChoice: false,
    featured: true,
  },
  [
    {
      price: 120000,
      cover: 0,
      images: photos([
        "orchid-120000-01.jpg",
        "orchid-120000-11.jpg",
        "orchid-120000-02.jpg",
        "orchid-120000-08.jpg",
        "orchid-120000-04.jpg",
        "orchid-120000-05.jpg",
        "orchid-120000-09.jpg",
        "orchid-120000-10.jpg",
        "orchid-120000-12.jpg",
      ]),
    },
  ],
);

/**
 * 금액이 같은 상품이 여러 개인 종류(치이카와 꽃다발 — 캐릭터마다 8만원)는 금액 대신 key로 id를 만든다.
 * 예: "doll-chiikawa"
 */
function defineKeyedCategory<const C extends ProductCategoryId, const K extends string>(
  info: CategoryInfo<C>,
  seeds: (Omit<Product, "id" | "category"> & { key: K })[],
) {
  return {
    ...info,
    startingPrice: lowestPrice(seeds),
    products: seeds.map(({ key, ...seed }) => ({
      ...seed,
      id: `${info.id}-${key}` as `${C}-${K}`,
      category: info.id,
    })),
  } satisfies ProductCategory;
}

/**
 * 탭 "초콜릿 꽃다발&인형꽃다발" (2026-11-17 사용자 요청, "치이카와 꽃다발"에서 바꿈 — 패키지 상품 탭)
 * 치이카와(먼작귀) 꽃다발이 위, 초콜릿 꽃다발이 아래. id는 저장된 예약 때문에 "doll" 그대로. 사진은 매장 예시 1장씩
 */
const doll = defineKeyedCategory(
  {
    id: "doll",
    thumbnail: "/flowers/doll-trio-01.jpg",
    colorChoice: true,
    featured: false,
  },
  [
    { key: "chiikawa", taxableAmount: 8000, price: 80000, cover: 0, images: photos(["doll-chiikawa-01.jpg"]) },
    { key: "hachiware", taxableAmount: 8000, price: 80000, cover: 0, images: photos(["doll-hachiware-01.jpg"]) },
    { key: "usagi", taxableAmount: 8000, price: 80000, cover: 0, images: photos(["doll-usagi-01.jpg"]) },
    { key: "trio", taxableAmount: 24000, price: 100000, cover: 0, images: photos(["doll-trio-01.jpg"]) },
    // 과세 부분(taxableAmount): 인형 1개 8,000 · 3총사 24,000 · 간식도 챙겼어? = 인형 8,000 + 사진 속 해피히포 4개 6,000 + 페레로로쉐 2개 6,000(2026-11-24 사용자 확인)
    // 하치와레 + 초콜릿(해피히포·페레로로쉐) 꽃다발 (2026-11-21 사용자 요청 — 제목·금액 사용자, 설명 Claude)
    { key: "hachiware-snack", taxableAmount: 20000, price: 90000, cover: 0, images: photos(["doll-hachiware-snack-01.jpg"]) },
    // 치이카와·하치와레·우사기 셋 + 크림 포장 축하 꽃다발 (2026-11-22 사용자 요청 — 제목·금액 사용자, 설명 Claude)
    { key: "trio-celebrate", highlight: "pick", taxableAmount: 24000, price: 110000, cover: 0, images: photos(["doll-trio-celebrate-01.jpg"]) },
    // 졸업식 포스터 대표 꽃다발 — 셋 + 크림 포장·노랑 꽃 9만원 (2026-12-15 사용자 요청, 이름·설명·외국어 Claude). 졸업 추천은 graduationPick
    { key: "trio-graduation", taxableAmount: 24000, price: 90000, cover: 0, images: photos(["doll-trio-graduation-01.jpg"]) },
    // 초콜릿 꽃다발 패키지 (2026-11-17 사용자 요청 — 주문 제작했던 꽃다발을 패키지로, 치이카와 아래)
    // 금액 = 8만원 꽃다발 + 초콜릿 단품 금액(해피히포 1,500·페레로로쉐 3,000, 사용자 확인), 실바핑크는 사용자가 정한 18만원
    { key: "choco-hippo15", taxableAmount: 22500, price: 102500, cover: 0, images: photos(["doll-choco-hippo15-01.jpg"]) },
    { key: "choco-hippo20", taxableAmount: 30000, price: 110000, cover: 0, images: photos(["doll-choco-hippo20-01.jpg"]) },
    { key: "choco-ferrero10", highlight: "pick", taxableAmount: 30000, price: 110000, cover: 0, images: photos(["doll-choco-ferrero10-01.jpg"]) },
    { key: "choco-ferrero15", taxableAmount: 45000, price: 125000, cover: 0, images: photos(["doll-choco-ferrero15-01.jpg"]) },
    { key: "choco-ferrero20", taxableAmount: 60000, price: 140000, cover: 0, images: photos(["doll-choco-ferrero20-01.jpg"]) },
    { key: "choco-silvapink", taxableAmount: 30000, price: 180000, cover: 0, images: photos(["doll-choco-silvapink-01.jpg"]) },
  ],
);

/**
 * 탭 "크리스마스 식물트리" (2026-11-17 사용자 요청) — 네이버 예약과 같은 상품·금액.
 * 받는 날 12/28까지만, 12/29부터 탭이 사라짐. 졸업시즌 6만원 규칙에서 빠짐(사용자 결정). 사진은 사용자가 준 원본 1장씩
 */
const xmastree = defineKeyedCategory(
  {
    id: "xmastree",
    thumbnail: "/flowers/xmastree-araucaria-01.jpg",
    colorChoice: false,
    featured: false,
    lastDate: "2026-12-28",
    minPriceExempt: true,
    // 2026-12-28 사용자 요청으로 탭을 없앰 — 내년에 다시 팔려면 hidden을 지우고 lastDate를 바꿈
    hidden: true,
  },
  [
    { key: "araucaria", price: 35000, cover: 0, images: photos(["xmastree-araucaria-01.jpg"]) },
    { key: "cypress", price: 35000, cover: 0, images: photos(["xmastree-cypress-01.jpg"]) },
    // 포인세티아 2개 품절 (2026-12-23 사용자 요청 — 카드사 심사 중이라 상품은 지우지 않고 품절 표시만)
    { key: "poinsettia-mini", price: 12000, cover: 0, images: photos(["xmastree-poinsettia-mini-01.jpg"]), soldOut: true },
    { key: "poinsettia-gift", price: 25000, cover: 0, images: photos(["xmastree-poinsettia-gift-01.jpg"]), soldOut: true },
  ],
);

/**
 * 탭 "화분" (2027-01-02 사용자 요청 — 그전엔 화분은 네이버 예약으로만). 금액·사진은 사용자, 설명·꽃말·용도·외국어는 Claude.
 * 호접난 바구니는 바구니가 그때그때 달라 사진과 디자인이 다를 수 있음(안내에 적음). 졸업시즌 6만원 규칙에서 빠짐(식물 — 트리와 같게)
 */
const pot = defineKeyedCategory(
  {
    id: "pot",
    thumbnail: "/flowers/pot-orchid-pink-02.jpg",
    colorChoice: false,
    featured: false,
    minPriceExempt: true,
    tallPhotos: true,
  },
  [
    { key: "schefflera", price: 70000, cover: 0, images: photos(["pot-schefflera-02.jpg", "pot-schefflera-03.jpg", "pot-schefflera-04.jpg", "pot-schefflera-05.jpg"]) },
    // 서양란 호접난 도자기 화분 2개 (2027-01-03 사용자 요청 — 금액·사진 사용자, 설명 Claude)
    { key: "orchid-pot-pink", highlight: "pick", sticker: "freeDelivery", price: 100000, cover: 0, images: photos(["pot-orchid-100000-01.jpg", "pot-orchid-100000-02.jpg"]) },
    { key: "orchid-pot-white", highlight: "pick", price: 80000, cover: 0, images: photos(["pot-orchid-80000-01.jpg", "pot-orchid-80000-02.jpg"]) },
    // 6만원 호접난 화분 (2027-01-03 사용자 요청). 화분 탭 사진은 배경을 정리한 사진(사용자가 Aside로 만듦, 2027-01-03 사용자 요청)
    { key: "orchid-pot-classic", price: 60000, cover: 0, images: photos(["pot-orchid-60000-02.jpg"]) },
    { key: "orchid-pink", highlight: "pick", sticker: "easyGift", price: 40000, cover: 0, images: photos(["pot-orchid-pink-02.jpg", "pot-orchid-pink-03.jpg", "pot-orchid-pink-04.jpg", "pot-orchid-pink-05.jpg", "pot-orchid-pink-06.jpg"]) },
    { key: "orchid-white", sticker: "easyGift", price: 40000, cover: 0, images: photos(["pot-orchid-white-02.jpg", "pot-orchid-white-03.jpg", "pot-orchid-white-04.jpg", "pot-orchid-white-05.jpg", "pot-orchid-white-06.jpg", "pot-orchid-white-07.jpg"]) },
  ],
);

export const productCategories: ProductCategory[] = [bouquet, basket, orchid, doll, pot, xmastree];

/** 손님 화면(탭·입구 카드)에 보여줄 종류 — hidden 뺌 */
export const shownCategories: ProductCategory[] = productCategories.filter((category) => !category.hidden);

/** 모든 상품 id — "bouquet-50000" | ... | "doll-chiikawa" (언어 파일의 products 키) */
export type ProductId = (typeof bouquet | typeof basket | typeof orchid | typeof doll | typeof pot | typeof xmastree)["products"][number]["id"];


export const allProducts: Product[] = productCategories.flatMap((category) => category.products);

/**
 * 매장 예약 넣기(관리자)에서만 고르는 상품 — 손님 화면·탭에는 안 나옴 (2026-12-02 사용자 요청: 기관 단체 주문 꽃다발 3만원, 2026-12-08 꽃다발 4만원 추가).
 * 이름은 저장된 예약에서 "꽃다발 3만원"(getSavedItemName의 종류+금액)으로 보임. 면세(꽃).
 */
/** 사이트에 없는 상품을 넣을 때 쓰는 "기타" (금액은 예약마다 다름) */
export const ETC_PRODUCT_ID = "etc-0";

export const storeOnlyProducts: Product[] = [
  { id: "bouquet-30000", category: "bouquet", price: 30000, cover: 0, images: [] },
  { id: "bouquet-40000", category: "bouquet", price: 40000, cover: 0, images: [] },
  // 난 화분 10만원 (2026-12-26 사용자 요청 — 경조사 난 화분 매장 주문). 리본 문구가 들어가서 리본을 고를 수 있는 꽃바구니 종류로 둠
  // (호접난 종류는 블랙보드만 되고 식당 칸이 붙음). 이름은 아래 storeOnlyItemNames로 "난 화분"
  { id: "orchidpot-100000", category: "basket", price: 100000, cover: 0, images: [] },
  // 기타 (2026-12-30 사용자 요청 — 네이버 예약의 화분 등 사이트에 없는 상품). 금액은 예약마다 직접(네이버 실결제 금액),
  // 네이버 상품 이름은 메시지 칸에 "[네이버 상품] …"으로 남김. 리본을 고를 수 있게 꽃바구니 종류로 둠
  { id: ETC_PRODUCT_ID, category: "basket", price: 0, cover: 0, images: [] },
];

/** 매장 전용 상품 중 종류 이름 대신 따로 부르는 이름 (관리자·노션·텔레그램·서류 — 한국어만) */
export const storeOnlyItemNames: Readonly<Record<string, string>> = {
  "orchidpot-100000": "난 화분",
  [ETC_PRODUCT_ID]: "기타",
};

/** 매장 예약 넣기에서 고를 수 있는 전체 상품 */
export const storeProducts: Product[] = [...allProducts, ...storeOnlyProducts];

export function getCategory(id: ProductCategoryId): ProductCategory {
  const category = productCategories.find((item) => item.id === id);
  if (!category) throw new Error(`Unknown category: ${id}`);
  return category;
}

/** 목록 끝 "다음 종류 보러 가기"용 — 마지막 다음은 처음 */
export function getNextCategory(id: ProductCategoryId): ProductCategory {
  const index = productCategories.findIndex((item) => item.id === id);
  return productCategories[(index + 1) % productCategories.length];
}

/** 인기 순위가 있는 상품을 먼저, 나머지는 금액순 */
export function sortProductsByRank(products: Product[]) {
  return [...products].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
}

/**
 * 졸업 추천 상품 (2026-12-15 사용자 요청 — 천안 새순 예약 사이트처럼 "졸업 추천" 표시).
 * 이 기간(한국 날짜, 둘 다 포함) 동안 categories 탭 목록 맨 위에 "🎓 졸업 추천" 표시와 함께 보임.
 * 시작은 인재개발원 승진식(12/18) 안내와 겹치지 않게 12/18부터(사용자 결정), 끝은 졸업시즌 끝. 규칙은 lib/graduationPick.ts
 */
export const graduationPick = {
  productId: "doll-trio-graduation",
  start: "2026-12-18",
  end: "2027-02-26",
  categories: ["bouquet", "doll"],
} as const satisfies { productId: ProductId; start: string; end: string; categories: readonly ProductCategoryId[] };
