import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import { buildMakeChecklist, buildNotMadeNameTags, buildNameTags, buildTopperList, buildNotionRows, buildUnpaidList, isUnpaidRow, makeCheckKey, NOTION_TABLE_HEADERS, reorderTableRows, sortNotionRows } from "@/lib/notionReservation";
import type { StoredReservation } from "@/types/reservation";

const bouquet = allProducts.find((product) => product.category === "bouquet")!;

const reservation: StoredReservation = {
  id: "5d7bbc7e-1111-2222-3333-444455556666",
  createdAt: "2026-11-10T01:00:00.000Z",
  status: "confirmed",
  adminMemo: '메모에 "따옴표"와, 쉼표',
  cancelRequest: null,
  reminderSentAt: null,
  cashReceiptIssuedAt: null,
  payment: null,
  request: {
    items: [{ productId: bouquet.id, category: bouquet.category, price: bouquet.price, quantity: 1 }],
    chocolates: [],
    deliveries: [
      {
        productId: bouquet.id,
        category: bouquet.category,
        price: bouquet.price,
        unitNo: 1,
        recipientName: "김영희",
        recipientPhone: "010-3333-4444",
        recipientAddress: "전주시 덕진구 1",
        topperSender: "",
        topperCourse: "",
        messageType: "none",
        memo: "",
        ribbonLeft: "",
        ribbonRight: "",
        blackboard: "",
        blackboardPreset: "",
      },
    ],
    totalQuantity: 1,
    totalPrice: bouquet.price,
    date: "2026-11-12",
    time: "15:00",
    ordererName: "홍길동",
    ordererPhone: "010-1111-2222",
    color: "auto",
    colorOther: "",
    receiveMethod: "delivery",
    forEvent: false,
    orchidDelivery: null,
    paymentMethod: "bank",
    paypalEmail: "",
    paypalAmount: 0,
    cashReceiptType: "none",
    cashReceiptNumber: "",
    cardKind: "keyin",
    tossPayment: false,
    cardPayer: "same",
    cardPayerContact: "",
    documents: [],
    documentCompany: "",
    documentBusinessNumber: "",
    submittedAt: "2026-11-10T01:00:00.000Z",
    privacyAgreed: true,
    locale: "ko",
  },
};

describe("노션 표 줄 (lib/notionReservation)", () => {
  const cell = (status: StoredReservation["status"], header: (typeof NOTION_TABLE_HEADERS)[number]) =>
    buildNotionRows({ ...reservation, status })[0][NOTION_TABLE_HEADERS.indexOf(header)];

  it("입금 여부를 결제 방법 칸 앞에 표시 — 접수면 [입금 전], 입금·결제 확인 이후는 [입금 확인]", () => {
    assert.equal(cell("received", "결제 방법").startsWith("🔴[입금 전] "), true);
    for (const status of ["confirmed", "made", "delivered"] as const) {
      assert.equal(cell(status, "결제 방법").startsWith("[입금 확인] "), true);
    }
  });

  it("취소면 입금 표시 없이 예약종류 앞에 [취소]", () => {
    assert.equal(cell("canceled", "결제 방법").startsWith("["), false);
    assert.equal(cell("canceled", "예약종류").startsWith("[취소] "), true);
  });

  it("쇼핑백·초콜릿은 따로 줄 없이 첫 줄 색감 칸에, 총액은 첫 줄 금액 칸에 한 번", () => {
    const price = (value: number) => `${value.toLocaleString("ko-KR")}원`;
    const total = bouquet.price * 2 + 4000;
    const rows = buildNotionRows({
      ...reservation,
      request: {
        ...reservation.request,
        deliveries: [reservation.request.deliveries[0], { ...reservation.request.deliveries[0], unitNo: 2 }],
        chocolates: [{ chocolateId: "shoppingbag", price: 2000, quantity: 2 }],
        totalPrice: total,
      },
    });
    const at = (row: number, header: (typeof NOTION_TABLE_HEADERS)[number]) => rows[row][NOTION_TABLE_HEADERS.indexOf(header)];
    assert.equal(rows.length, 2);
    assert.match(at(0, "원하시는 색감"), /추가: 🛍️ 꽃다발 쇼핑백 ×2$/);
    assert.doesNotMatch(at(1, "원하시는 색감"), /쇼핑백/);
    assert.equal(at(0, "금액"), `${price(bouquet.price)} (총 ${price(total)})`);
    assert.equal(at(1, "금액"), price(bouquet.price));
    // 한 줄·옵션 없음이면 총액 생략
    assert.equal(cell("confirmed", "금액"), price(bouquet.price));
  });

  it("표 칸 수 = 머리글 수, 맨 앞 제작 칸은 제작 완료·전달 완료면 ✅ (2026-12-03)", () => {
    assert.equal(buildNotionRows(reservation)[0].length, NOTION_TABLE_HEADERS.length);
    assert.equal(NOTION_TABLE_HEADERS[0], "제작");
    assert.equal(cell("confirmed", "제작"), "⬜");
    assert.equal(cell("received", "제작"), "⬜");
    assert.equal(cell("made", "제작"), "✅");
    assert.equal(cell("delivered", "제작"), "✅");
  });
});

describe("받는분 이름표 목록", () => {
  const row = (name: string, receive: string, kind = "꽃다발") => {
    const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
    cells[NOTION_TABLE_HEADERS.indexOf("받는분 성함")] = name;
    cells[NOTION_TABLE_HEADERS.indexOf("받는 방법")] = receive;
    cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
    return cells;
  };
  it("상품 1개당 1줄, 취소·픽업은 빼고, 이름 없으면 (성함 미입력)", () => {
    const tags = buildNameTags([
      row("김하나", "배송"),
      row("김하나", "배송"),
      row("(성함 미입력)", "배송"),
      row("(예약자 픽업)", "매장에서 픽업"),
      row("이두리", "배송", "[취소] 꽃바구니"),
    ]);
    assert.equal(tags.title, "받는분 이름표 (3장 · 상품 1개당 1장)");
    assert.deepEqual(tags.lines, ["김하나\n김하나\n(성함 미입력)"]);
  });
});

describe("토퍼 문구 모음", () => {
  const row = (topper: string, name: string, receipt: string, kind = "꽃다발") => {
    const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
    cells[NOTION_TABLE_HEADERS.indexOf("토퍼")] = topper;
    cells[NOTION_TABLE_HEADERS.indexOf("받는분 성함")] = name;
    cells[NOTION_TABLE_HEADERS.indexOf("접수번호")] = receipt;
    cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
    return cells;
  };
  it("상품 1개당 1줄, 취소·토퍼 없는 줄은 빼고, 빈 칸은 (비어 있음)으로 셈", () => {
    const list = buildTopperList([
      row("총무과 일동", "김하나", "AAAA1111"),
      row("(비어 있음)", "", "BBBB2222"),
      row("", "이두리", "CCCC3333"),
      row("감사과", "박세리", "DDDD4444", "[취소] 꽃바구니"),
    ]);
    assert.equal(list.title, "토퍼 문구 (2개 · 비어 있음 1개)");
    assert.deepEqual(list.lines, ["총무과 일동\n(비어 있음)"]);
  });
  it("꽃바구니·꽃다발 토퍼를 따로 (치이카와 꽃다발은 꽃다발 쪽)", () => {
    const rows = [
      row("총무과 일동", "김하나", "AAAA1111", "꽃바구니"),
      row("감사과", "이두리", "BBBB2222", "꽃다발"),
      row("인사과", "박세리", "CCCC3333", "치이카와 꽃다발"),
    ];
    const basket = buildTopperList(rows, "basket");
    assert.equal(basket.title, "꽃바구니 토퍼 문구 (1개)");
    assert.deepEqual(basket.lines, ["총무과 일동"]);
    const bouquet = buildTopperList(rows, "bouquet");
    assert.equal(bouquet.title, "꽃다발 토퍼 문구 (2개)");
  });
});

describe("제작 체크 목록", () => {
  const row = (receipt: string, name: string, kind = "꽃바구니") => {
    const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
    cells[NOTION_TABLE_HEADERS.indexOf("접수번호")] = receipt;
    cells[NOTION_TABLE_HEADERS.indexOf("받는분 성함")] = name;
    cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
    cells[NOTION_TABLE_HEADERS.indexOf("금액")] = "100,000원";
    cells[NOTION_TABLE_HEADERS.indexOf("날짜/시간대")] = "2026. 11. 27.(금) 오전 8시 인재개발원";
    cells[NOTION_TABLE_HEADERS.indexOf("보내는분 성함")] = "홍길동";
    return cells;
  };
  it("상품 1개당 한 줄, 끝에 (접수번호-순번), 취소는 뺌", () => {
    const list = buildMakeChecklist([row("A1B2C3D4", "김하나"), row("A1B2C3D4", "이두리"), row("FFFF0000", "박셋", "[취소] 꽃다발")]);
    assert.equal(list.title, "제작 체크 (2개)");
    assert.deepEqual(list.items.map((item) => item.key), ["A1B2C3D4-1", "A1B2C3D4-2"]);
    assert.equal(list.items[1].text, "오전 8시 꽃바구니 100,000원 · 받는분 이두리 · 보내는분 홍길동 (A1B2C3D4-2)");
    assert.equal(makeCheckKey(list.items[1].text), "A1B2C3D4-2");
  });
});

describe("노션 표 칸 순서 (예약종류 맨 앞 — 2026-12-02)", () => {
  it("예전 순서 표의 줄을 머리글 이름대로 옮기고, 칸 이름이 다르면 null", () => {
    assert.equal(NOTION_TABLE_HEADERS[1], "예약종류");
    const rest = NOTION_TABLE_HEADERS.filter((name) => name !== "예약종류");
    const oldHeader = [...rest.slice(0, 8), "예약종류", ...rest.slice(8)];
    const oldRow = oldHeader.map((name) => `값-${name}`);
    const [header, row] = reorderTableRows(oldHeader, [oldHeader, oldRow])!;
    assert.deepEqual(header, [...NOTION_TABLE_HEADERS]);
    assert.deepEqual(row, NOTION_TABLE_HEADERS.map((name) => `값-${name}`));
    assert.equal(reorderTableRows(["다른 칸", ...oldHeader.slice(1)], [oldRow]), null);
  });
});

describe("꽃다발·꽃바구니 이름표 따로 (2026-12-02)", () => {
  it("꽃다발(치이카와 꽃다발 포함)·꽃바구니만 골라 담고, 취소·픽업은 빼며 제목이 전체 이름표와 겹치지 않음", () => {
    const row = (kind: string, name: string, receive = "배송") => {
      const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
      cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
      cells[NOTION_TABLE_HEADERS.indexOf("받는분 성함")] = name;
      cells[NOTION_TABLE_HEADERS.indexOf("받는 방법")] = receive;
      return cells;
    };
    const rows = [row("꽃다발", "가"), row("꽃바구니", "나"), row("치이카와 꽃다발", "다"), row("[취소] 꽃바구니", "라"), row("호접난", "마"), row("꽃다발", "바", "매장에서 픽업")];
    const bouquet = buildNameTags(rows, "bouquet");
    const basket = buildNameTags(rows, "basket");
    assert.deepEqual(bouquet.lines, ["가\n다"]);
    assert.deepEqual(basket.lines, ["나"]);
    assert.ok(bouquet.title.startsWith("꽃다발 이름표 (2장"));
    assert.ok(basket.title.startsWith("꽃바구니 이름표 (1장"));
    assert.equal(buildNameTags(rows).lines[0].split("\n").length, 4);
  });
});

describe("노션 표 정렬 — 꽃바구니 → 꽃다발 → 그 밖 (2026-12-02)", () => {
  it("묶음 순서대로, 같은 묶음 안은 원래 순서, [취소] 표시는 무시", () => {
    const row = (kind: string, id: string) => {
      const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
      cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
      cells[NOTION_TABLE_HEADERS.indexOf("접수번호")] = id;
      return cells;
    };
    const rows = [row("꽃다발", "1"), row("호접난", "2"), row("꽃바구니", "3"), row("치이카와 꽃다발", "4"), row("[취소] 꽃바구니", "5"), row("꽃다발", "6")];
    const order = sortNotionRows(rows).map((cells) => cells[NOTION_TABLE_HEADERS.indexOf("접수번호")]);
    assert.deepEqual(order, ["3", "5", "1", "4", "6", "2"]);
  });

  it("같은 묶음 안은 금액 비싼 것부터, 같은 금액은 원래 순서 (2026-12-17)", () => {
    const row = (kind: string, price: string, id: string) => {
      const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
      cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
      cells[NOTION_TABLE_HEADERS.indexOf("금액")] = price;
      cells[NOTION_TABLE_HEADERS.indexOf("접수번호")] = id;
      return cells;
    };
    const rows = [
      row("꽃다발", "60,000원", "1"),
      row("꽃바구니", "80,000원", "2"),
      row("꽃다발", "100,000원 (총 103,000원)", "3"),
      row("꽃바구니", "150,000원", "4"),
      row("꽃다발", "60,000원", "5"),
      row("호접난", "120,000원", "6"),
    ];
    const order = sortNotionRows(rows).map((cells) => cells[NOTION_TABLE_HEADERS.indexOf("접수번호")]);
    assert.deepEqual(order, ["4", "2", "3", "1", "5", "6"]);
  });
});

describe("입금 전 주문 모음 (2026-12-02)", () => {
  const row = (receipt: string, payment: string, kind = "꽃바구니", price = "100,000원") => {
    const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
    cells[NOTION_TABLE_HEADERS.indexOf("접수번호")] = receipt;
    cells[NOTION_TABLE_HEADERS.indexOf("결제 방법")] = payment;
    cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
    cells[NOTION_TABLE_HEADERS.indexOf("금액")] = price;
    cells[NOTION_TABLE_HEADERS.indexOf("보내는분 성함")] = "홍길동";
    cells[NOTION_TABLE_HEADERS.indexOf("보내는분 연락처")] = "010-1111-2222";
    return cells;
  };
  it("입금 전 예약만 1건 1줄(상품 여러 개는 묶고 총액), 예전 [입금 전] 표시도 셈", () => {
    const rows = [
      row("AAAA1111", "🔴[입금 전] 계좌이체", "꽃바구니", "100,000원 (총 160,000원)"),
      row("AAAA1111", "🔴[입금 전] 계좌이체", "꽃다발", "60,000원"),
      row("BBBB2222", "[입금 확인] 계좌이체"),
      row("CCCC3333", "[입금 전] 카드 결제", "꽃다발", "80,000원"),
    ];
    assert.equal(isUnpaidRow(rows[2]), false);
    const list = buildUnpaidList(rows);
    assert.equal(list.title.startsWith("🔴 입금 전 주문 (2건)"), true);
    assert.deepEqual(list.lines, [
      "AAAA1111 · 홍길동 010-1111-2222 · 꽃바구니, 꽃다발 · 160,000원\nCCCC3333 · 홍길동 010-1111-2222 · 꽃다발 · 80,000원",
    ]);
    assert.deepEqual(buildUnpaidList([rows[2]]), { title: "🔴 입금 전 주문 (0건)", lines: [] });
  });
});

describe("제작 전 이름표 (2026-12-03)", () => {
  it("제작 칸이 ⬜인 줄의 받는분 이름만, 취소·픽업은 빼고 제목은 다른 이름표와 겹치지 않음", () => {
    const row = (made: string, name: string, receive = "배송", kind = "꽃다발") => {
      const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
      cells[NOTION_TABLE_HEADERS.indexOf("제작")] = made;
      cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
      cells[NOTION_TABLE_HEADERS.indexOf("받는분 성함")] = name;
      cells[NOTION_TABLE_HEADERS.indexOf("받는 방법")] = receive;
      return cells;
    };
    const rows = [row("✅", "가"), row("⬜", "나"), row("⬜", "다", "배송", "꽃바구니"), row("⬜", "라", "매장에서 픽업"), row("", "마", "배송", "[취소] 꽃다발")];
    const list = buildNotMadeNameTags(rows);
    assert.deepEqual(list.lines, ["나\n다"]);
    assert.match(list.title, /^제작 전 이름표 \(2장/);
    assert.equal(buildNotMadeNameTags([row("✅", "가")]).lines.length, 0);
  });
  it("제작 완료(✅)된 꽃은 이름표·토퍼 문구에서 빠짐", () => {
    const row = (made: string, name: string, topper: string, kind = "꽃바구니") => {
      const cells: string[] = NOTION_TABLE_HEADERS.map(() => "");
      cells[NOTION_TABLE_HEADERS.indexOf("제작")] = made;
      cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] = kind;
      cells[NOTION_TABLE_HEADERS.indexOf("받는분 성함")] = name;
      cells[NOTION_TABLE_HEADERS.indexOf("받는 방법")] = "배송";
      cells[NOTION_TABLE_HEADERS.indexOf("토퍼")] = topper;
      return cells;
    };
    const rows = [row("✅", "가", "총무과"), row("⬜", "나", "감사과"), row("✅", "다", "인사과", "꽃다발")];
    const tags = buildNameTags(rows);
    assert.deepEqual(tags.lines, ["나"]);
    assert.match(tags.title, /(1장 · 상품 1개당 1장 · 제작 완료 2개는 뺌)/);
    assert.deepEqual(buildNameTags(rows, "bouquet").lines, []);
    const toppers = buildTopperList(rows, "basket");
    assert.deepEqual(toppers.lines, ["감사과"]);
    assert.equal(toppers.title, "꽃바구니 토퍼 문구 (1개 · 제작 완료 1개는 뺌)");
  });
});
