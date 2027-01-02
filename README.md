# 새순꽃집 꽃다발·꽃바구니·호접난 예약 페이지

꽃다발·꽃바구니·상견례 호접난을 함께 담아 **한 번에 예약**하는 페이지.

Next.js (App Router) + Tailwind CSS. 배포: https://saesoon-flower.vercel.app (GitHub `main`에 push하면 Vercel 자동 배포)
저장: Supabase · 새 예약 알림: 텔레그램 · 날짜별 제작 표: 노션

```bash
npm run dev    # http://localhost:3000
npm run build
npm run lint
npm test       # 핵심 규칙 자동 검사 (tests/ — 예약 가능 시간·받는 분 같음·서버 검사·조회 규칙·백업 파일·노션 표 줄)
```

## 폴더 구조

```
src/
├─ app/                      페이지 진입점 (page.tsx, layout.tsx, globals.css) · privacy/ 개인정보 처리방침 · guide/[slug] 구글 검색용 주제별 소개 페이지(내용 data/guidePages, 한국어) · photo/[id] 손님이 문자 링크로 보는 완성 사진 · robots.ts·sitemap.ts · check/ 손님 예약 조회·취소 · documents/pdf/ 서류 PDF 다운로드(POST) · cron/tomorrow-reminders/ 매일 저녁 내일 예약 목록(Vercel Cron, vercel.json)
│  └─ admin/                 관리자 페이지 — login / 목록(page.tsx, ?status= 필터) / [id] 상세 / cash-receipts 현금영수증 신청 내역(접수 달별, ?month=, 발급 완료 체크 — lib/cashReceipts) / photos 사진 관리(올리기·지우기·순서·대표 — lib/sitePhotos) / sales 통합 매출(페이히어 포스 엑셀 올리기 + 사이트·네이버, 전년·지난주 대비, 해마다 추이, 대목 예측 — lib/posSales·lib/salesAnalysis·lib/peakForecast, 저장 server/posSales) / forecast 예약 예상(고른 날짜 최종 몇 건·꽃 몇 개 — lib/reservationForecast) / purchase-invoices 매입 계산서 확인(통장 출금 ↔ 홈택스 매입 계산서, lib/purchaseInvoices·lib/spreadsheetRead·lib/xlsRead(옛날 .xls)·lib/pdfTable(통장 PDF — 브라우저에서 components/admin/readPdfTable이 pdfjs로 읽음), 짝 규칙은 server/purchaseRules)
├─ proxy.ts                  /admin 요청마다 로그인 세션 갱신 (Next 16: middleware → proxy)
├─ components/
│  ├─ lookup/                손님 예약 조회·취소 — ReservationLookup(예약자 이름+연락처), LookupResultList(여러 건이면 목록), LookupReservationDetails, LookupCancelPanel(입금 전 취소 / 입금 후 환불 계좌 받고 취소 요청), LookupRecipientEditPanel(받는 분 정보 고치기)
│  ├─ admin/                 관리자 화면 — CancelRequestCard(손님 취소 요청·환불 계좌), AdminHeader, AdminSidebar(PC 왼쪽 세로 메뉴 — 목록은 adminMenu), LoginForm, StatusFilterTabs, StatusBadge, ReservationListItem, AdminDaySummary(목록 위 오늘·내일·입금 전 요약), ReservationDetail(위쪽 바로가기 줄), StatusChanger, AdminMemoForm, AdminDocuments, NotionSyncButton, ReminderToggle(안내 문자 보냄 표시), PhotoSlotEditor(사진 자리 하나 고치기), CompletionPanel·CompletionPhotoList·OrdererSmsSender(완성 사진 찍기·고르기 + 지금 문자 보내기)
│  ├─ driver/                기사님 화면(/driver) — DriverJobCard(배송 한 건: 전화·지도·주소 복사 큰 버튼), DriverCopyButton, DriverAnswerButtons, DriverPhotoUpload, DriverLoginForm
│  ├─ layout/                StoreHeader(예약 조회 버튼 — /check에선 숨김 + 소개 사이트 + LanguageSwitcher 🌐), Hero([꽃 예약하기]·[매장 위치] 버튼), StoreQuickInfo(사진 아래 매장 한 줄 요약), StoreInfoSections(신청서 아래 손님 후기·매장 안내·무료배송·자주 묻는 질문 — 문구 i18n/storeInfo/, 연락처 data/shop의 storeContact), SiteFooter — 매장 공통 화면
│  ├─ reservation/           예약 기능
│  │  ├─ ReservationPage.tsx   섹션 조립만 담당
│  │  ├─ useReservation.ts     상태·제출 로직 (submit → server/actions/reservation 으로 저장)
│  │  ├─ sections.ts           섹션 id, form id, 스크롤 함수
│  │  ├─ BookingSteps          "예약은 3단계면 끝나요" (누르면 그 단계로 이동)
│  │  ├─ CategoryEntry / NaverBookingBanner   첫 화면 상품 종류 입구 카드 + 네이버 예약 바로가기 (신청서 쓰기 전에 나눔)
│  │  ├─ ProductSection / ProductOption / ProductPhotos / CategoryNotice   종류 탭 + 수량 + "꼭 확인해 주세요"
│  │  ├─ SpecialEventBanner / EventDayNotice   특별한 날(인재개발원 승진식 등) 첫 화면 안내 + 날짜 섹션 안내
│  │  ├─ DateTimeSection / Calendar / TimeSlotGroup
│  │  ├─ RecipientMessageField / UnitDetailCard / MessageEditor   상품 1개마다 받는 분·메시지 ("앞과 같음")
│  │  └─ ReserveSection / OrdererForm / PaymentMethodField / BankAccountCard / DocumentRequestField / DocumentsPanel / BusinessDocumentView / ColorField / ReceiveMethodField(픽업/배송 + 배송비 안내) / OrchidDeliveryField(배송이면 호접난 식당) / PrivacyConsentField / OrderSummary / ReservationComplete / ShareReservationButtons(카카오톡으로 나에게 보내기·복사) / SubmitBar
│  └─ ui/                    Field, Checkbox, QuantityStepper, SectionHeading, ErrorText, icons … 재사용 부품
├─ server/                   서버 전용 (브라우저로 안 감) — env(환경변수 읽기 전부), supabase(DB·로그인 클라이언트), auth(requireAdmin), reservations(저장·목록·수정), notify(새 예약 텔레그램 알림), notion(날짜별 예약 표 올리기), documentDownload(서류 PDF 받기 — 연락처 또는 관리자 확인), reminders(내일 예약 목록 텔레그램), autoSms(정해진 시간 자동 문자 — 규칙은 lib/autoSms, cron/auto-sms가 10분마다), completionPhotos(완성 사진 비공개 보관함), sms(SMS Gate로 문자 발송·최근 문자 상태), smsHealth(매장 폰 멈춤 텔레그램 알림 — 규칙 lib/smsGateHealth) · documentPdf/(서류 PDF 그리기 + 한글 글꼴)
│  ├─ toss.ts                토스페이먼츠 API(결제 승인·조회·취소, 비밀 키) + syncTossPayment(결제 기록 저장·상태 자동 변경·알림 한 곳)
│  └─ actions/               "use server" 함수 — reservation(고객 신청 검사·저장), lookup(손님 조회·취소·받는 분 고치기 — 매번 예약자 이름+연락처 재확인), admin(로그인·로그아웃·상태·메모·노션 다시 올리기·안내 문자 보냄 표시), payment(손님 결제창 다시 열기·결제 승인), adminPayment(토스 다시 확인·결제 취소)
├─ hooks/                    useNow(한국 시각), useLocale(언어·useT), useLookupT(조회 화면 문구 — i18n/lookup/), useStoreInfoT(첫 화면 매장 소개 문구 — i18n/storeInfo/), usePhotos(관리자가 바꾼 사진 반영), useActiveSection, useElementWidth
├─ lib/                      순수 함수 (date, time, events, format, selection, units, payment, reservationRequest, reservationValidation, documents, minPrice — 졸업시즌 등 기간별 최소 금액은 data/reservationOptions의 minPricePeriods)
│                            + 매장용 한국어 표시: adminFormat(관리자 화면 공용), reservationNotice(텔레그램 문구), reminderNotice(내일 예약 목록 문구), notionReservation(노션 표 칸) · supabaseUrl(Supabase 공개 설정) · reservationShare(완료 화면 카카오톡 공유 글, 카카오 키)
├─ i18n/                     화면 문구 — ko(기준)·en·ja·zh·vi. 모양이 ko와 다르면 타입 오류 / index.ts: 언어 목록·messages
├─ data/                     정적 데이터 (products, chocolates, shop — 검색 정보 searchInfo 포함, reservationOptions, events, guidePages) — 금액·사진·날짜·선택지 코드만, 문구는 i18n
└─ types/                    공용 타입 (ReservationRequest = 저장할 예약 한 건)
public/chocolates/          초콜릿 사진 ({초콜릿 id}-01.jpg)
supabase/schema.sql          예약 표 만들기 (Supabase SQL Editor에서 한 번 실행)
.env.example                 환경변수 이름 (값은 .env.local · Vercel에 직접)
public/flowers/              상품 사진 ({종류}-{금액}-{번호}.jpg — bouquet, basket, orchid)
```

## 규칙 (코드가 꼬이지 않도록)

1. **의존 방향은 한쪽으로만**: `types → data → i18n → lib → server → hooks → components/ui → components/(layout|reservation|admin) → app`
   - 환경변수는 `server/env.ts`에서만 읽는다 (proxy처럼 server-only를 못 쓰는 곳의 Supabase 공개 설정은 `lib/supabaseUrl.ts`의 `getSupabasePublicConfig`). 비밀 값은 로그에 남기지 않는다.
   - `server/`는 서버에서만 실행. 관리자 페이지·관리자 서버 함수는 **맨 앞에서 `requireAdmin()`** 을 부른다. DB는 `server/reservations.ts`로만 접근한다.
   - 아래 계층이 위 계층을 import 하지 않는다. (예: `lib`에서 컴포넌트 import 금지)
   - 컴포넌트끼리 서로 import 하는 순환을 만들지 않는다.
2. **상태는 `useReservation` 한 곳에서만** 관리하고, 섹션 컴포넌트는 props로 받아 그리기만 한다.
3. **문자열 id는 `sections.ts` 상수**를 사용한다. (`"sizes"` 같은 값을 직접 쓰지 않기)
4. **색상은 `globals.css`의 토큰**(`text-ink`, `bg-brand` …)만 사용한다. hex 직접 쓰지 않기. 브랜드 색(인디핑크)을 바꿀 땐 `--color-brand*` 값만 수정.
5. 매장 정보(계좌·네이버 링크·소개 사이트 링크 `siteUrl`/`siteLinksByCategory`)는 `data/shop.ts`, 상품(꽃다발·꽃바구니·호접난)은 `data/products.ts`에서만 수정한다.
   **화면 문구는 컴포넌트에 직접 쓰지 않고** `useT()`(hooks/useLocale)로 언어 파일에서 꺼낸다. 문구를 바꾸면 5개 언어 파일을 함께 바꾼다. 서류·관리자 화면은 `ko`를 직접 쓴다.
   종류 이름을 화면 문구에 직접 나열하지 말고 `getCategoryNames(t)` / `productCategories`를 쓴다.
   새 상품 종류를 추가할 땐 아래 순서로 (타입 오류가 빠진 곳을 알려준다):
   `types`의 `ProductCategoryId` → `products.ts` (`colorChoice`, `featured`) → 각 언어 파일의 `categories`·`products` (안내는 `notice`) → `shop.ts`의 네이버 링크 → `reservationOptions.ts`의 `messageOptionsByCategory`.
   초콜릿(꽃과 함께 담는 추가 옵션)은 `data/chocolates.ts`(id·금액·사진)와 언어 파일 `chocolate.items`(이름·설명)에서만 수정한다. 받는 분·메시지 칸은 없고 금액만 합계에 더해진다. 초콜릿 칸(`ChocolateField`)은 상품 고르기 바로 아래(`ReservationPage`)에 있다.
   치이카와 인형 단품도 같은 목록의 한 줄(`kind: "doll"`, `dollChoices`) — 초콜릿 칸 안 초콜릿 아래에 보이고(`withDolls`), "초콜릿도 함께?" 창에는 안 나온다.
   인형꽃다발(`doll`)처럼 **금액이 같은 상품이 여러 개인 종류**는 `defineKeyedCategory`로 금액 대신 key로 id를 만들고("doll-chiikawa"), 언어 파일 `products`에 `name`을 둔다 — 담은 상품·관리자·알림·노션·서류 이름은 `getItemName`(화면 상품) / `getSavedItemName`(저장된 예약)으로만 만든다.
   꽃다발 쇼핑백도 같은 목록의 한 줄(`kind: "bag"`, `shoppingBag`)이라 저장·합계·서류·알림은 초콜릿과 같은 길을 타고, 화면만 꽃다발 목록 맨 위(`ShoppingBagOption`, 문구 `chocolate.bag`)에 따로 보인다. 초콜릿만 볼 땐 `chocolateChoices`·`hasChocolate`, 매장용 그림글자는 `getAddOnIcon`.
   **화면에 사진을 그릴 땐 data의 `images`·`image`·`thumbnail`을 직접 쓰지 않고 `usePhotos()`(hooks/usePhotos)로 꺼낸다** — 관리자 `/admin/photos`에서 바꾼 사진이 반영되게. 사진 자리 목록·검사·순서 바꾸기는 `lib/sitePhotos.ts` 하나(기본 사진은 data에서 읽고, 바꾼 자리만 `site_photos` 표가 덮어씀), DB·보관함은 `server/sitePhotos.ts`, 저장은 `server/actions/photos.ts`(맨 앞 `requireAdmin`, 저장 뒤 `revalidatePath("/")`). 첫 화면은 `app/page.tsx`가 서버에서 읽어 `PhotoOverridesProvider`로 내려주고 못 읽으면 기본 사진으로 뜬다. 새 사진 자리(예: 새 상품)는 data에 추가하면 `photoSlots`에 자동으로 생긴다.
   블랙보드 문구 선택지(예: 호접난 "알아서 써주세요" 등)는 `reservationOptions.ts`의 `blackboardPresetsByCategory`(실제 적힐 한국어)와 언어 파일 `blackboardPresets`(선택지 이름)에서 수정한다. ("직접 입력"은 자동으로 붙음) 저장된 선택지 id로 찾을 땐 `findBlackboardPreset`.
   새 메시지 방식이 필요하면 `MessageType`·`UnitMessage` → `lib/units.ts`(빈 값·설명) → `lib/reservationRequest.ts` → `MessageEditor`.
6. 신청서 input의 `name`은 `ReservationFormField`와 같아야 하고, 입력값은 `lib/reservationRequest.ts`에서만 읽는다.
   받는 분·메시지는 상품 1개 단위 상태(`UnitDetail`)로 관리하고, "앞과 같음" 해석은 `lib/units.ts`의 `resolveUnits` 하나로만 한다.
7. 고객 신청 저장은 `useReservation.ts`의 `submit` → `server/actions/reservation.ts`(`validateReservationRequest`로 다시 검사 → `insertReservation`) 한 길로만 한다. 새 예약 알림(`server/notify.ts`, 문구는 `lib/reservationNotice.ts`)도 이 서버 함수에서 저장 성공 뒤 `after()`로 보낸다 — 알림 실패가 예약을 막지 않게.
   손님 예약 조회·취소는 `server/actions/lookup.ts` 한 길로만 한다. 조회는 예약자 이름(`isSameName`)+연락처(`isSamePhone`)가 모두 맞아야 하고, 취소는 고른 예약의 접수번호까지 다시 확인한다. 규칙(누가 무엇을 할 수 있나)은 `lib/customerLookup.ts`의 `getCustomerCancelOption` 하나: 접수 → 바로 취소("이미 입금했어요"면 취소 요청) / 입금·결제 확인 → 취소 요청(계좌이체는 환불 계좌 필수) / 제작 완료 이후 → 전화. 취소 요청은 `cancel_request` 칸에만 저장하고 상태는 매장이 환불 후 관리자에서 "취소"로 바꾼다. 조회 화면 문구는 `i18n/lookup/{언어}.ts`.
   손님 받는 분 정보 고치기(성함·연락처·배송지, 호접난 식당만)도 같은 파일의 `editRecipientsByCustomer` — 취소처럼 접수번호 직접 입력 필요. 기한·검사·텔레그램 문구는 `lib/recipientEdit.ts` 하나(토·일·공휴일 예약은 그 전 평일 17시 전 / 9시 이전 예약은 전날 17시 전 / 그 외 3시간 전), 저장 `saveCustomerRecipientEdit` 뒤 `after()`로 텔레그램 알림 + 노션 다시 맞춤.
   관리자 화면·텔레그램·노션에 쓰는 한국어 설명(결제 방법·호접난 받는 방법·색감·메시지 등)은 `lib/adminFormat.ts`의 `describe…` 함수를 같이 쓴다 — 곳곳에서 따로 만들지 않는다.
   노션 날짜별 예약 표는 손님 신청·손님 취소(`after()`, `syncReservationToNotionById`)와 관리자 상태·메모 저장 뒤 `server/notion.ts`의 `syncReservationToNotion` 하나로만 맞춘다 (취소가 아니면 받는 날짜 페이지 표에 추가, 접수번호 칸으로 찾아 갱신, 취소면 [취소] 표시). 표 칸·페이지 이름은 `lib/notionReservation.ts`.
8. 온라인 결제(토스페이먼츠)는 `TOSS_CLIENT_KEY`·`TOSS_SECRET_KEY`가 있을 때만 켜진다(`server/env.ts`의 `getTossEnv`). 계좌이체 = 예약 전용 가상계좌, 개인카드 = 카드 결제창, 법인카드(`cardKind: "keyin"`)·PayPal은 예전처럼 매장이 처리. 온라인 결제 여부(`tossPayment`)는 서버 검사(`validateReservationRequest`의 `tossEnabled`)가 정한다.
   결제창은 브라우저 `components/reservation/tossCheckout.ts`에서만 열고, 결과는 `app/payments/toss/success`(승인 — `server/actions/payment.ts`, 금액은 예약 기록과 비교)·`fail`, 입금 소식은 `app/api/toss/webhook`(보낸 내용은 믿지 않고 주문번호로 토스에 다시 조회). 결제 기록 저장·'입금·결제 확인'으로 바꾸기·텔레그램·노션은 `server/toss.ts`의 `syncTossPayment` 한 곳. 규칙(주문번호·입금 기한·다시 결제 가능 여부·덮어쓰기)은 `lib/tossPayment.ts`. 카드번호는 사이트로 오지 않는다.
9. 견적서·거래명세표 내용은 `lib/documents.ts`의 `buildBusinessDocument` 하나로만 만든다 (화면 미리보기·PDF 다운로드 공용). 공급자 정보는 `data/shop.ts`의 `businessInfo`.
   서류 PDF는 `components/ui/DocumentDownloadButton` → `app/documents/pdf/route.ts`(POST) → `server/documentDownload.ts`의 `getDocumentPdf` 한 길로만 받는다 (손님은 예약 id + 예약자 연락처, 관리자는 로그인으로 확인. 요청한 서류만). 이메일 발송은 없음(사용자 결정). PDF 모양은 `server/documentPdf/BusinessDocumentPdf.tsx` — 화면 `BusinessDocumentView`를 바꾸면 같이 바꾼다. 글꼴·직인 파일은 `next.config.ts`의 `outputFileTracingIncludes`로 배포에 포함.
   예약 전 안내 문자는 자동 발송하지 않는다. 매일 저녁(`vercel.json` — UTC 09시 = 한국 18시대, Hobby는 그 시간 안 아무 때나) `app/cron/tomorrow-reminders`(`CRON_SECRET` 확인) → `server/reminders.ts`의 `sendTomorrowReminderList` 가 한국 시각 기준 내일 예약(취소 제외)을 텔레그램으로 보내고, 매장은 문자를 보낸 뒤 관리자 상세 `ReminderToggle`로 표시한다(`reminder_sent_at` 칸, schema.sql 2026-09-16 추가 SQL). 문구는 `lib/reminderNotice.ts`.
10. 특별한 날(인재개발원 승진식·장기과정 수료식·빼빼로데이·크리스마스이브·크리스마스)은 `data/events.ts`의 `specialEvents`에 한 줄 추가한다. 토퍼가 없는 날(빼빼로데이·크리스마스)은 `topperCategories: []` + 평소 시간(`allSlots`), 첫 화면 버튼은 `bannerCategories`, 안내 앞 그림글자는 `icon`. (예: `institutePromotion(12, "2027-01-15")`, `instituteLongCourse("2027-02-26")`)
   달력 표시·그날 고를 수 있는 시간(`slots`)·첫 화면 배너(마감 지나면 자동으로 다음 일정)·예약 마감 안내가 자동으로 따라온다.
   그날 신청서에 "○○ 꽃인가요? 예/아니요"(`EventOrderField`, 저장 `forEvent`)가 나오고, 예일 때만 토퍼 칸 — **보내는 분 이름 또는 팀 이름 한 칸**(`Topper.sender`, 저장 `topperSender`, 최대 40자). 받는 분 이름·직급을 적는 분이 많아 2026-09-29에 이름·직급(수료 과정) 두 칸을 합쳤다(예전 기록은 `server/reservations.ts`의 `oldTopperText`로 이어 붙여 읽음). 새 행사 종류는 `EventKind` → 언어 파일 `events`(토퍼 제목·예 버튼 포함) → `notionReservation`의 `eventPagePrefix` 순서로 (타입 오류가 알려줌). 예약 가능 여부는 `lib/time.ts`의 `isSlotBookable` 하나로만 판단한다.
