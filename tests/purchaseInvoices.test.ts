import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strToU8, zipSync } from "fflate";
import {
  ALL_MONTHS,
  buildInvoiceRequestText,
  buildPurchaseCheckReminder,
  invoiceDeadline,
  buildPurchaseCheck,
  emptyPurchaseRules,
  formatPeriod,
  monthlyBreakdown,
  summarizeUnissued,
  guessSupplier,
  paperKey,
  parseAmount,
  parseBankTable,
  parseDateCell,
  parseInvoiceTable,
  payeeKey,
  sanitizePurchaseRules,
  type PurchaseRules,
} from "@/lib/purchaseInvoices";
import { parseDelimitedText, parseHtmlTable, readSpreadsheetBytes, UnreadableFileError } from "@/lib/spreadsheetRead";

/** 11월·10월 계산서 발행 기한(12/10)이 지난 날 */
const AFTER = "2026-12-20";

const tsv = (rows: string[][]) => rows.map((r) => r.join("\t")).join("\n");

// 홈택스 매입 계산서 목록 (한 줄 머리)
const hometaxOneRow = tsv([
  ["전자계산서 목록조회"],
  ["작성일자", "승인번호", "발급일자", "공급자사업자등록번호", "종사업장번호", "상호", "대표자명", "공급받는자사업자등록번호", "상호", "대표자명", "합계금액", "공급가액", "품목명"],
  ["2026-11-03", "20261103-41000000-aaaa", "2026-11-03", "123-45-67890", "", "(주)한빛꽃도매", "박도매", "102-16-53653", "새순", "김래인", "330,000", "330,000", "장미"],
  ["2026-11-20", "20261120-41000000-bbbb", "2026-11-20", "123-45-67890", "", "(주)한빛꽃도매", "박도매", "102-16-53653", "새순", "김래인", "200,000", "200,000", "안개"],
  ["2026-11-10", "20261110-41000000-cccc", "2026-11-10", "222-33-44444", "", "그린자재", "이자재", "102-16-53653", "새순", "김래인", "55,000", "50,000", "포장지"],
  ["2026-10-28", "20261028-41000000-dddd", "2026-10-28", "333-44-55555", "", "꽃길농원", "최농원", "102-16-53653", "새순", "김래인", "90,000", "90,000", "호접난"],
]);

// 두 줄 머리 (위 "공급자" 합친 칸)
const hometaxTwoRow = tsv([
  ["작성일자", "승인번호", "공급자", "", "", "공급받는자", "", "합계금액", "공급가액", "세액"],
  ["", "", "사업자등록번호", "상호", "대표자명", "사업자등록번호", "상호", "", "", ""],
  ["20261105", "A1", "2223344444", "그린자재", "이자재", "1021653653", "새순", "11,000", "10,000", "1,000"],
]);

// 국민은행 모양 (보낸분/받는분)
const kbBank = tsv([
  ["거래내역조회"],
  ["거래일시", "적요", "보낸분/받는분", "송금메모", "출금액(원)", "입금액(원)", "잔액(원)"],
  ["2026.11.03 10:11:12", "인터넷", "한빛꽃도매", "", "330,000", "0", "1,000,000"],
  ["2026.11.21 10:11:12", "모바일", "한빛꽃도매", "", "180,000", "0", "820,000"],
  ["2026.11.11 09:00:00", "인터넷", "이자재", "", "55,000", "0", "765,000"],
  ["2026.11.15 09:00:00", "인터넷", "정상가", "", "77,000", "0", "688,000"],
  ["2026.11.25 09:00:00", "자동이체", "건물월세", "", "1,500,000", "0", "100,000"],
  ["2026.11.26 09:00:00", "입금", "손님", "", "0", "70,000", "170,000"],
]);

describe("표 읽기 (lib/spreadsheetRead)", () => {
  it("엑셀 복사(탭)·CSV(따옴표·쉼표)", () => {
    assert.deepEqual(parseDelimitedText("a\tb\n1\t2\n"), [["a", "b"], ["1", "2"]]);
    assert.deepEqual(parseDelimitedText('이름,금액\n"꽃, 도매","1,000"'), [["이름", "금액"], ["꽃, 도매", "1,000"]]);
  });

  it("HTML로 된 .xls (colspan 칸 맞춤)", () => {
    const html = "<table><tr><th colspan=2>거래일시</th><th>출금</th></tr><tr><td>2026.11.01</td><td>x</td><td>1,000</td></tr></table>";
    assert.deepEqual(parseHtmlTable(html), [["거래일시", "", "출금"], ["2026.11.01", "x", "1,000"]]);
  });

  it(".xlsx (공유 문자열·빈 칸 건너뜀)", () => {
    const sheet = `<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>46329</v></c><c r="C2" t="inlineStr"><is><t>꽃&amp;잎</t></is></c></row></sheetData></worksheet>`;
    const shared = `<sst><si><t>작성일자</t></si><si><r><t>상</t></r><r><t>호</t></r></si></sst>`;
    const bytes = zipSync({ "xl/worksheets/sheet1.xml": strToU8(sheet), "xl/sharedStrings.xml": strToU8(shared) });
    assert.deepEqual(readSpreadsheetBytes(bytes), [["작성일자", "", "상호"], ["46329", "", "꽃&잎"]]);
  });

  it("못 읽는 옛날 .xls(망가진 파일)는 안내 오류 — 읽히는 .xls는 tests/xlsRead.test.ts", () => {
    assert.throws(() => readSpreadsheetBytes(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])), UnreadableFileError);
  });
});

describe("칸 값 읽기", () => {
  it("날짜", () => {
    assert.equal(parseDateCell("2026.11.03 14:22:10"), "2026-11-03");
    assert.equal(parseDateCell("2026/1/3"), "2026-01-03");
    assert.equal(parseDateCell("20261103"), "2026-11-03");
    assert.equal(parseDateCell("2026년 11월 3일"), "2026-11-03");
    assert.equal(parseDateCell("46329"), "2026-11-03");
    assert.equal(parseDateCell("합계"), null);
  });
  it("금액", () => {
    assert.equal(parseAmount("1,234,000원"), 1234000);
    assert.equal(parseAmount("-5,000"), -5000);
    assert.equal(parseAmount(""), null);
  });
});

describe("홈택스 매입 계산서 표", () => {
  it("한 줄 머리 — 공급자 칸(첫 번째 상호·등록번호)", () => {
    const result = parseInvoiceTable(parseDelimitedText(hometaxOneRow));
    assert.ok(result);
    assert.equal(result.invoices.length, 4);
    assert.equal(result.invoices[0].bizNo, "1234567890");
    assert.equal(result.invoices[0].supplierName, "(주)한빛꽃도매");
    assert.equal(result.invoices[0].ceoName, "박도매");
    assert.equal(result.invoices[2].total, 55000);
  });

  it("두 줄 머리 + 합계금액", () => {
    const result = parseInvoiceTable(parseDelimitedText(hometaxTwoRow));
    assert.ok(result);
    assert.deepEqual(
      result.invoices.map((i) => [i.date, i.bizNo, i.supplierName, i.total]),
      [["2026-11-05", "2223344444", "그린자재", 11000]],
    );
  });

  it("우리 가게가 공급자인 줄(매출)은 뺌", () => {
    const sales = tsv([
      ["작성일자", "승인번호", "공급자사업자등록번호", "상호", "합계금액"],
      ["2026-11-01", "S1", "102-16-53653", "새순", "100,000"],
    ]);
    const result = parseInvoiceTable(parseDelimitedText(sales));
    assert.equal(result?.invoices.length, 0);
    assert.equal(result?.skippedOwn, 1);
  });

  it("통장 표는 계산서 표가 아님", () => {
    assert.equal(parseInvoiceTable(parseDelimitedText(kbBank)), null);
  });
});

describe("통장 거래내역 표", () => {
  it("출금만, 받는 분은 '보낸분/받는분' 칸 먼저", () => {
    const result = parseBankTable(parseDelimitedText(kbBank));
    assert.ok(result);
    assert.equal(result.payments.length, 5);
    assert.equal(result.payments[0].payee, "한빛꽃도매");
    assert.equal(result.payments[0].amount, 330000);
  });

  it("구분(입금/출금) + 거래금액 모양", () => {
    const table = parseDelimitedText(
      tsv([
        ["거래일자", "구분", "거래금액", "거래내용"],
        ["2026-11-02", "출금", "10,000", "그린자재"],
        ["2026-11-02", "입금", "20,000", "손님"],
      ]),
    );
    const result = parseBankTable(table);
    assert.deepEqual(result?.payments.map((p) => [p.payee, p.amount]), [["그린자재", 10000]]);
  });

  it("받는 분 칸을 직접 고르면 그 칸", () => {
    const result = parseBankTable(parseDelimitedText(kbBank), 1);
    assert.equal(result?.payments[0].payee, "인터넷");
  });
});

describe("맞춰 보기", () => {
  const invoices = parseInvoiceTable(parseDelimitedText(hometaxOneRow))!.invoices;
  const payments = parseBankTable(parseDelimitedText(kbBank))!.payments;

  it("자동 짝짓기 — 상호 일부·대표자 이름, 후보가 둘 이상이면 안 함", () => {
    const suppliers = [
      { bizNo: "1", name: "(주)한빛꽃도매", ceoName: "박도매" },
      { bizNo: "2", name: "그린자재", ceoName: "이자재" },
      { bizNo: "3", name: "그린자재 2호점", ceoName: "" },
    ];
    assert.equal(guessSupplier("한빛꽃도매", suppliers)?.bizNo, "1");
    assert.equal(guessSupplier("이자재", suppliers)?.bizNo, "2");
    assert.equal(guessSupplier("그린자재", suppliers), null);
    assert.equal(guessSupplier("김", suppliers), null);
  });

  it("규칙 없이 — 받음/금액 다름/계산서만/누구인지 모름", () => {
    const check = buildPurchaseCheck(invoices, payments, emptyPurchaseRules, AFTER);
    assert.deepEqual(check.months, ["2026-11", "2026-10"]);
    const nov = check.byMonth["2026-11"];
    const byName = Object.fromEntries(nov.map((v) => [v.name, v]));
    assert.equal(byName["(주)한빛꽃도매"].status, "diff"); // 510,000 보냄 vs 530,000 계산서
    assert.equal(byName["(주)한빛꽃도매"].paid, 510000);
    assert.equal(byName["(주)한빛꽃도매"].invoiced, 530000);
    assert.equal(byName["그린자재"].status, "ok");
    assert.equal(byName["그린자재"].payees[0].auto, true);
    assert.equal(check.byMonth["2026-10"][0].status, "invoiceOnly");
    assert.deepEqual(check.unknown.map((u) => u.payee), ["건물월세", "정상가"]);
    assert.equal(nov[0].status, "diff"); // 문제 있는 것부터
  });

  it("규칙 — 계산서 필요 없음 / 계산서 없는 업체 → 빠짐 / 종이로 받음", () => {
    const rules: PurchaseRules = {
      payees: {
        [payeeKey("건물월세")]: { kind: "ignore" },
        [payeeKey("정상가")]: { kind: "vendor", bizNo: null, name: "정상가 리본" },
      },
      paper: {},
      shift: {},
    };
    let check = buildPurchaseCheck(invoices, payments, rules, AFTER);
    assert.equal(check.unknown.length, 0);
    assert.equal(check.ignored[0].payee, "건물월세");
    const missing = check.byMonth["2026-11"].find((v) => v.name === "정상가 리본");
    assert.equal(missing?.status, "missing");
    assert.equal(check.byMonth["2026-11"][0].status, "missing");

    rules.paper[paperKey("2026-11", missing!.key)] = true;
    check = buildPurchaseCheck(invoices, payments, rules, AFTER);
    assert.equal(check.byMonth["2026-11"].find((v) => v.name === "정상가 리본")?.status, "paper");
    // 전체 기간에서는 종이 표시가 달마다라 "없음"으로 남음
    assert.equal(check.byMonth[ALL_MONTHS].find((v) => v.name === "정상가 리본")?.status, "missing");
  });

  it("같은 계산서·출금을 두 번 붙여넣어도 한 번만", () => {
    const check = buildPurchaseCheck([...invoices, ...invoices], [...payments, ...payments], emptyPurchaseRules, AFTER);
    assert.equal(check.byMonth["2026-11"].find((v) => v.name === "그린자재")?.paid, 55000);
  });

  it("저장된 규칙 정리", () => {
    assert.deepEqual(
      sanitizePurchaseRules({ payees: { a: { kind: "vendor", bizNo: "12", name: 3 }, b: { kind: "x" }, c: { kind: "ignore" } }, paper: { k: true, j: 1 } }),
      { payees: { a: { kind: "vendor", bizNo: null, name: "" }, c: { kind: "ignore" } }, paper: { k: true }, shift: {} },
    );
  });
});

describe("발행 기한 · 다음 달 결제 · 요청 문구 · 매달 알림", () => {
  const invoices = parseInvoiceTable(parseDelimitedText(hometaxOneRow))!.invoices;
  const payments = parseBankTable(parseDelimitedText(kbBank))!.payments;
  const rules = (): PurchaseRules => ({
    payees: { [payeeKey("정상가")]: { kind: "vendor", bizNo: null, name: "정상가 리본" }, [payeeKey("건물월세")]: { kind: "ignore" } },
    paper: {},
    shift: {},
  });

  it("발행 기한 = 다음 달 10일 (12월 → 다음 해 1월)", () => {
    assert.equal(invoiceDeadline("2026-11"), "2026-12-10");
    assert.equal(invoiceDeadline("2026-12"), "2027-01-10");
  });

  it("기한(12/10) 전·당일엔 '기한 전', 다음 날부터 '계산서 없음'", () => {
    const find = (today: string) =>
      buildPurchaseCheck(invoices, payments, rules(), today).byMonth["2026-11"].find((v) => v.name === "정상가 리본")!;
    assert.equal(find("2026-12-05").status, "waiting");
    assert.equal(find("2026-12-05").deadline, "2026-12-10");
    assert.equal(find("2026-12-10").status, "waiting");
    assert.equal(find("2026-12-11").status, "missing");
    // 계산서가 모자란 '금액 다름'도 기한 전엔 기다림, 계산서가 더 많은 건 그대로 '금액 다름'
    const hanbit = (today: string) =>
      buildPurchaseCheck(invoices, payments, rules(), today).byMonth["2026-11"].find((v) => v.name === "(주)한빛꽃도매")!;
    assert.equal(hanbit("2026-12-05").status, "diff"); // 보냄 510,000 < 계산서 530,000
  });

  it("전체 기간 — 기한 전 달에 보낸 돈만큼만 모자라면 '기한 전'", () => {
    const extra = [...payments, { id: "x", date: "2026-12-02", payee: "이자재", amount: 20000 }];
    const all = (today: string) =>
      buildPurchaseCheck(invoices, extra, rules(), today).byMonth[ALL_MONTHS].find((v) => v.name === "그린자재")!;
    assert.equal(all("2026-12-20").status, "waiting"); // 12월분 20,000원은 1/10까지
    assert.equal(all("2027-01-11").status, "diff");
  });

  it("다음 달 결제 업체 — 12월 초에 보낸 돈을 11월 계산서와 맞춤", () => {
    const monthly = [
      { id: "i1", date: "2026-11-30", bizNo: "5555555555", supplierName: "월말꽃도매", ceoName: "", total: 400000, item: "" },
    ];
    // 금액이 계산서와 정확히 같으면 체크 없이도 자동으로 맞춤, 다르면(380,000) 체크해야 함
    const paid = [{ id: "p1", date: "2026-12-03", payee: "월말꽃도매", amount: 400000 }];
    assert.equal(buildPurchaseCheck(monthly, paid, rules(), "2027-01-20").byMonth["2026-11"][0].status, "ok");
    const short = [{ id: "p1", date: "2026-12-03", payee: "월말꽃도매", amount: 380000 }];
    const base = rules();
    let check = buildPurchaseCheck(monthly, short, base, "2027-01-20");
    assert.equal(check.byMonth["2026-11"][0].status, "invoiceOnly");
    assert.equal(check.byMonth["2026-12"][0].status, "missing");
    check = buildPurchaseCheck(monthly, short, { ...base, shift: { "biz:5555555555": true } }, "2027-01-20");
    assert.equal(check.byMonth["2026-11"][0].status, "diff");

    base.shift["biz:5555555555"] = true;
    check = buildPurchaseCheck(monthly, paid, base, "2027-01-20");
    assert.deepEqual(check.months, ["2026-11"]);
    const nov = check.byMonth["2026-11"][0];
    assert.equal(nov.status, "ok");
    assert.equal(nov.shifted, true);
    assert.equal(nov.payments[0].forMonth, "2026-11");
  });

  describe("나눠 보낸 돈 ↔ 한 번에 발행된 계산서", () => {
    const biz = "7777777777";
    const invoice = (id: string, date: string, total: number) => ({ id, date, bizNo: biz, supplierName: "나눔꽃도매", ceoName: "", total, item: "" });
    const pay = (id: string, date: string, amount: number) => ({ id, date, payee: "나눔꽃도매", amount });
    const TODAY = "2027-03-01";
    const vendor = (check: ReturnType<typeof buildPurchaseCheck>, month: string) => check.byMonth[month]?.find((v) => v.name === "나눔꽃도매");

    it("10월·11월에 세 번 나눠 보냄 → 11월 말 계산서 한 장과 맞춤 (10월 '계산서 없음' 안 뜸)", () => {
      const check = buildPurchaseCheck(
        [invoice("i1", "2026-11-30", 300000)],
        [pay("p1", "2026-10-20", 100000), pay("p2", "2026-11-05", 120000), pay("p3", "2026-11-20", 80000)],
        rules(),
        TODAY,
      );
      assert.deepEqual(check.months, ["2026-11"]);
      const nov = vendor(check, "2026-11")!;
      assert.equal(nov.status, "ok");
      assert.equal(nov.paid, 300000);
      assert.equal(nov.payments[0].forMonth, "2026-11"); // 10/20 보낸 돈 → 화면에 "11월 계산서와 맞춤"
      assert.equal(vendor(check, "2026-10"), undefined);
    });

    it("계산서를 먼저 받고 다음 달에 나눠 냄", () => {
      const check = buildPurchaseCheck(
        [invoice("i1", "2026-10-31", 500000)],
        [pay("p1", "2026-11-10", 250000), pay("p2", "2026-12-10", 250000)],
        rules(),
        TODAY,
      );
      assert.equal(vendor(check, "2026-10")!.status, "ok");
      assert.deepEqual(check.months, ["2026-10"]);
    });

    it("다른 달 것은 그대로 — 달마다 맞는 계산서가 있으면 옮기지 않음", () => {
      const check = buildPurchaseCheck(
        [invoice("i1", "2026-10-31", 100000), invoice("i2", "2026-11-30", 200000)],
        [pay("p1", "2026-10-20", 100000), pay("p2", "2026-11-05", 120000), pay("p3", "2026-11-20", 80000)],
        rules(),
        TODAY,
      );
      assert.equal(vendor(check, "2026-10")!.status, "ok");
      assert.equal(vendor(check, "2026-11")!.status, "ok");
      assert.equal(vendor(check, "2026-11")!.paid, 200000);
    });

    it("합이 계산서와 정확히 같지 않으면 옮기지 않음 / 너무 먼(4달 전) 출금은 안 묶음", () => {
      let check = buildPurchaseCheck(
        [invoice("i1", "2026-11-30", 300000)],
        [pay("p1", "2026-10-20", 100000), pay("p2", "2026-11-05", 150000)],
        rules(),
        TODAY,
      );
      assert.equal(vendor(check, "2026-10")!.status, "missing");
      assert.equal(vendor(check, "2026-11")!.status, "diff");
      check = buildPurchaseCheck([invoice("i1", "2026-11-30", 200000)], [pay("p1", "2026-07-20", 100000), pay("p2", "2026-11-05", 100000)], rules(), TODAY);
      assert.equal(vendor(check, "2026-07")!.status, "missing");
    });
  });

  describe("1년 총액으로 보기 (2026-12-01 사용자 요청)", () => {
    const inv = (id: string, bizNo: string, name: string, date: string, total: number) => ({ id, date, bizNo, supplierName: name, ceoName: "", total, item: "" });
    const pay = (id: string, payee: string, date: string, amount: number) => ({ id, date, payee, amount });
    const invs = [
      inv("a1", "1111111111", "가꽃도매", "2026-03-31", 100000), // 3월에 보낸 돈이 4·5월에도 있지만 1년 합계만 맞으면 됨
      inv("a2", "1111111111", "가꽃도매", "2026-06-30", 230000),
      inv("b1", "2222222222", "나자재", "2026-05-10", 50000),
      inv("c1", "3333333333", "다리본", "2026-08-01", 90000),
      inv("x1", "1111111111", "가꽃도매", "2025-12-31", 70000),
    ];
    const pays = [
      pay("p1", "가꽃도매", "2026-03-10", 60000),
      pay("p2", "가꽃도매", "2026-04-10", 70000),
      pay("p3", "가꽃도매", "2026-05-10", 100000),
      pay("p4", "가꽃도매", "2026-07-10", 100000),
      pay("q1", "나자재", "2026-05-01", 80000), // 계산서 50,000 → 30,000 발행 안 됨
      pay("r1", "다리본", "2026-08-01", 60000), // 계산서가 30,000 많음
      pay("s1", "가꽃도매", "2025-12-01", 70000),
    ];
    const check = buildPurchaseCheck(invs, pays, rules(), "2027-02-01");

    it("해 탭 — 최근 해부터, 업체별 1년 합계로 상태", () => {
      assert.deepEqual(check.years, ["2026", "2025"]);
      const y = Object.fromEntries(check.byYear["2026"].map((v) => [v.name, v]));
      assert.equal(y["가꽃도매"].status, "ok"); // 330,000 = 330,000 (달마다는 안 맞음)
      assert.equal(y["가꽃도매"].paid, 330000);
      assert.equal(y["나자재"].status, "diff");
      assert.equal(y["다리본"].status, "diff");
      assert.equal(check.byYear["2026"][0].name, "나자재"); // 발행 안 된 금액이 큰 업체가 위
      assert.equal(check.byYear["2025"][0].status, "ok");
    });

    it("발행 안 된 금액 합계 / 계산서가 더 많은 곳은 따로", () => {
      assert.deepEqual(summarizeUnissued(check.byYear["2026"]), { unissued: 30000, unissuedVendors: 1, waiting: 0, over: 30000, overVendors: 1 });
    });

    it("업체 카드 달별 표", () => {
      const ga = check.byYear["2026"].find((v) => v.name === "가꽃도매")!;
      assert.deepEqual(
        monthlyBreakdown(ga).map((r) => [r.month, r.paid, r.invoiced]),
        // 5/10 보낸 100,000원은 3/31 계산서 100,000원과 금액이 같아 3월로 묶임(나눠 보낸 돈 맞추기)
        [
          ["2026-03", 160000, 100000],
          ["2026-04", 70000, 0],
          ["2026-06", 0, 230000],
          ["2026-07", 100000, 0],
        ],
      );
      assert.match(buildInvoiceRequestText(check.byYear["2026"][0], "2026")!, /2026년 거래분/);
      assert.equal(formatPeriod("2026"), "2026년");
    });

    it("12월에 보낸 돈은 다음 해 1월 10일까지 '기한 전'", () => {
      const dec = buildPurchaseCheck([], [pay("d1", "나자재", "2026-12-20", 40000)], { ...rules(), payees: { [payeeKey("나자재")]: { kind: "vendor", bizNo: null, name: "나자재" } } }, "2027-01-05");
      assert.deepEqual(summarizeUnissued(dec.byYear["2026"]), { unissued: 0, unissuedVendors: 0, waiting: 40000, over: 0, overVendors: 0 });
    });
  });

  it("요청 문구 — 계산서 없음·금액 다름만, 우리 상호·사업자번호·보낸 날짜와 금액", () => {
    const check = buildPurchaseCheck(invoices, payments, rules(), AFTER);
    const nov = check.byMonth["2026-11"];
    const missing = buildInvoiceRequestText(nov.find((v) => v.name === "정상가 리본")!, "2026-11")!;
    assert.ok(missing.includes("새순(사업자등록번호 102-16-53653)"), missing);
    assert.match(missing, /11월 거래분 계산서가 홈택스에서 아직 확인되지 않아/);
    assert.ok(missing.includes("11/15 77,000원 (합계 77,000원)"), missing);
    const diff = buildInvoiceRequestText(nov.find((v) => v.name === "(주)한빛꽃도매")!, "2026-11")!;
    assert.ok(diff.includes("계산서: 11/3 330,000원, 11/20 200,000원 (합계 530,000원)"), diff);
    assert.match(diff, /계산서 금액이 더 많은데/);
    assert.equal(buildInvoiceRequestText(nov.find((v) => v.name === "그린자재")!, "2026-11"), null);
  });

  it("매달 11일에만 텔레그램 알림", () => {
    const text = buildPurchaseCheckReminder("2026-12-11", "https://x/admin/purchase-invoices")!;
    assert.match(text, /2026년 11월 매입 계산서 확인할 때예요/);
    assert.ok(text.includes("발행 기한(12/10)이 지났어요"), text);
    assert.ok(text.endsWith("https://x/admin/purchase-invoices"), text);
    assert.match(buildPurchaseCheckReminder("2027-01-11", null)!, /2026년 12월/);
    assert.equal(buildPurchaseCheckReminder("2026-12-10", null), null);
    assert.equal(buildPurchaseCheckReminder("2026-12-12", null), null);
  });
});
