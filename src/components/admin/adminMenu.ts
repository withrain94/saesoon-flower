/** 도구·분석 메뉴 — PC 왼쪽 세로 메뉴(AdminSidebar)와 휴대폰 첫 화면 바둑판(app/admin/page)이 같이 씀 */
export const adminMenu = [
  {
    title: "예약 넣기",
    links: [
      { href: "/admin/store", label: "📞 매장 예약 넣기", note: "전화·문자·카톡 주문 붙여넣기" },
      { href: "/admin/naver", label: "📗 네이버 예약 넣기", note: "상세 글 붙여넣기 · 엑셀 확인" },
    ],
  },
  {
    title: "분석",
    links: [
      { href: "/admin/traffic", label: "⏰ 시간대 분석", note: "붐비는 때·한가한 때 · 손님 수" },
      { href: "/admin/sales", label: "📈 통합 매출", note: "포스·사이트·네이버 · 대목 예측" },
      { href: "/admin/stats", label: "📊 고객 분석", note: "신규·재구매·경로·인기 상품" },
      { href: "/admin/forecast", label: "🔮 예약 예상", note: "날짜별 최종 몇 건·꽃 몇 개" },
      { href: "/admin/reviews", label: "⭐ 손님 후기", note: "전달 완료 뒤 후기 · 첫 화면 공개" },
    ],
  },
  {
    title: "돈·서류·사진",
    links: [
      { href: "/admin/cash-receipts", label: "🧾 현금영수증", note: "세금계산서 · 달별 발급 체크" },
      { href: "/admin/receivables", label: "💼 기업 후불", note: "미수금 · 계산서 발행" },
      { href: "/admin/courier", label: "🛵 기사님 정산", note: "카카오퀵 기준 요금 · 3.3% · 실지급" },
      { href: "/admin/purchase-invoices", label: "📥 매입 계산서", note: "보낸 돈 ↔ 홈택스 계산서" },
      { href: "/admin/photos", label: "🖼 사진 관리", note: "올리기·지우기·순서" },
    ],
  },
];
