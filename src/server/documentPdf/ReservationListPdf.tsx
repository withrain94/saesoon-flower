import "server-only";

import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { DELIVERY_COLUMNS, PICKUP_COLUMNS, type PrintList, type PrintRow } from "@/lib/reservationPrint";
import { PDF_FONT_FAMILY } from "./BusinessDocumentPdf";

/**
 * 관리자 "픽업 목록 인쇄" PDF — 가로 A4. 위: 픽업 예약 큰 글씨 표(맨 앞 체크 칸), 아래: 배송 예약 작은 참고 표.
 * 내용은 lib/reservationPrint
 */

const COLOR = { ink: "#111111", sub: "#666666", line: "#9a9a9a", head: "#eeeeee", warn: "#c00000", warnBg: "#fde8e8" };

/** 체크 칸 + PICKUP_COLUMNS 너비 (합 100%) */
const PICKUP_WIDTHS = ["6%", "8%", "13%", "15%", "14%", "20%", "9%", "15%"];
/** DELIVERY_COLUMNS 너비 */
const DELIVERY_WIDTHS = ["8%", "15%", "11%", "16%", "36%", "14%"];

const styles = StyleSheet.create({
  page: { fontFamily: PDF_FONT_FAMILY, fontSize: 10, color: COLOR.ink, paddingTop: 26, paddingBottom: 30, paddingHorizontal: 22, lineHeight: 1.35 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 6 },
  title: { fontSize: 15, fontWeight: 700 },
  summary: { fontSize: 10, color: COLOR.sub },
  table: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: COLOR.line },
  row: { flexDirection: "row", borderBottomWidth: 0.8, borderColor: COLOR.line },
  head: { backgroundColor: COLOR.head, fontWeight: 700 },
  groupStart: { borderTopWidth: 1.4, borderTopColor: COLOR.ink },
  sameRecipient: { backgroundColor: COLOR.head },
  cell: { paddingVertical: 5, paddingHorizontal: 4, borderRightWidth: 0.5, borderColor: COLOR.line },
  checkCell: { alignItems: "center", justifyContent: "flex-start", paddingTop: 6 },
  checkBox: { width: 16, height: 16, borderWidth: 1.2, borderColor: COLOR.ink },
  big: { fontSize: 12, fontWeight: 700 },
  unpaid: { color: COLOR.warn, fontWeight: 700, backgroundColor: COLOR.warnBg },
  sectionTitle: { marginTop: 14, marginBottom: 4, fontSize: 10, fontWeight: 700, color: COLOR.sub },
  small: { fontSize: 7.5 },
  empty: { marginTop: 16, marginBottom: 8, textAlign: "center", fontSize: 12, color: COLOR.sub },
  footer: { position: "absolute", bottom: 14, left: 22, right: 22, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: COLOR.sub },
});

function HeadRow({ labels, widths, small }: { labels: readonly string[]; widths: string[]; small?: boolean }) {
  return (
    <View style={[styles.row, styles.head, small ? styles.small : {}]} fixed>
      {labels.map((label, index) => (
        <Text key={label} style={[styles.cell, { width: widths[index], textAlign: "center" }]}>
          {label}
        </Text>
      ))}
    </View>
  );
}

function PickupRow({ row }: { row: PrintRow }) {
  const paymentIndex = PICKUP_COLUMNS.indexOf("결제");
  return (
    <View style={styles.row} wrap={false}>
      <View style={[styles.cell, styles.checkCell, { width: PICKUP_WIDTHS[0] }]}>
        <View style={styles.checkBox} />
      </View>
      {row.cells.map((text, index) => (
        <Text
          key={index}
          style={[
            styles.cell,
            { width: PICKUP_WIDTHS[index + 1] },
            index <= 1 ? styles.big : {},
            index === paymentIndex && row.unpaid ? styles.unpaid : {},
          ]}
        >
          {text}
        </Text>
      ))}
    </View>
  );
}

/** PDF 문서(renderToBuffer에 넘길 값). printedAt: "11. 26. 오후 6:30" 같은 출력 시각 */
export function buildReservationListPdf(list: PrintList, printedAt: string) {
  return (
    <Document title={list.title}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View style={styles.header} fixed>
          <Text style={styles.title}>{list.title}</Text>
          <Text style={styles.summary}>{list.summary}</Text>
        </View>

        {list.pickups.length === 0 ? (
          <Text style={styles.empty}>이 날 픽업 예약이 없어요.</Text>
        ) : (
          <View style={styles.table}>
            <HeadRow labels={["찾아감", ...PICKUP_COLUMNS]} widths={PICKUP_WIDTHS} />
            {list.pickups.map((row, rowIndex) => (
              <PickupRow key={rowIndex} row={row} />
            ))}
          </View>
        )}

        {list.deliveries.length > 0 && (
          <View>
            <Text style={styles.sectionTitle} minPresenceAhead={40}>
              배송 {list.deliveries.length}개 (참고 — 매장 픽업 아님)
            </Text>
            <View style={[styles.table, styles.small]}>
              <HeadRow labels={DELIVERY_COLUMNS} widths={DELIVERY_WIDTHS} small />
              {list.deliveries.map((row, rowIndex) => (
                <View
                  key={rowIndex}
                  // 받는 분이 바뀌는 곳에 굵은 선 (같은 분에게 가는 꽃은 모아서 — 2026-12-02)
                  style={[
                    styles.row,
                    row.groupStart && rowIndex > 0 ? styles.groupStart : {},
                    row.sameRecipient ? styles.sameRecipient : {},
                  ]}
                  wrap={false}
                >
                  {row.cells.map((text, index) => (
                    <Text
                      key={index}
                      style={[
                        styles.cell,
                        { width: DELIVERY_WIDTHS[index], paddingVertical: 3 },
                        index === DELIVERY_COLUMNS.indexOf("결제") && row.unpaid && text ? styles.unpaid : {},
                      ]}
                    >
                      {text}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.footer} fixed>
          <Text>출력 {printedAt} · 찾아가시면 체크</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
