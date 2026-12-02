"use client";

import { useState, useTransition } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { chocolates } from "@/data/chocolates";
import {
  productCategories,
  storeOnlyProducts,
  storeProducts,
} from "@/data/products";
import { ko } from "@/i18n/ko";
import { formatAdminItemName } from "@/lib/adminFormat";
import { editReservationProducts } from "@/server/actions/admin";
import type { ReservationRequest } from "@/types/reservation";

const inputClass =
  "w-full rounded-lg border border-field bg-white px-3 py-2 text-[14px] text-ink focus:border-brand focus:outline-none";

const addOnName = (id: string) =>
  ko.chocolate.items[id as keyof typeof ko.chocolate.items]?.name ?? id;

/**
 * 관리자 예약 상세 "🛒 상품·금액 고치기" (2026-12-02 사용자 요청) — 꽃 상품 1개마다 상품·금액 바꾸기·빼기·더하기,
 * 초콜릿·인형·쇼핑백 수량. 규칙은 lib/productEdit, 저장은 server/actions/admin의 editReservationProducts
 */
export default function ReservationProductEditor({
  id,
  request,
}: {
  id: string;
  request: ReservationRequest;
}) {
  const [open, setOpen] = useState(false);
  const [units, setUnits] = useState(() =>
    request.deliveries.map((delivery, index) => ({
      key: `old-${index}`,
      from: index as number | null,
      productId: delivery.productId,
      price: String(delivery.price),
    })),
  );
  const [addOns, setAddOns] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (request.chocolates ?? []).map((addOn) => [
        addOn.chocolateId,
        String(addOn.quantity),
      ]),
    ),
  );
  /** 저장하면서 주문자에게 "예약 내용이 변경되었습니다" 문자 (2026-12-02 사용자 요청, 기본 켜짐) */
  const [notify, setNotify] = useState(true);
  const [result, setResult] = useState<{ error: boolean; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const addOnIds = [
    ...new Set([
      ...chocolates.map((chocolate) => chocolate.id as string),
      ...Object.keys(addOns),
    ]),
  ];
  const addOnPrice = (addOnId: string) =>
    request.chocolates?.find((addOn) => addOn.chocolateId === addOnId)?.price ??
    chocolates.find((chocolate) => chocolate.id === addOnId)?.price ??
    0;
  const total =
    units.reduce((sum, unit) => sum + (Number(unit.price) || 0), 0) +
    addOnIds.reduce(
      (sum, addOnId) =>
        sum + addOnPrice(addOnId) * (Number(addOns[addOnId]) || 0),
      0,
    );

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setResult(null);
          }}
          className="rounded-lg border border-field bg-white px-3 py-2 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
        >
          🛒 상품·금액 고치기
        </button>
        {result && !result.error && (
          <span aria-live="polite" className="text-[12px] text-sub">
            {result.text}
          </span>
        )}
      </div>
    );
  }

  const setUnit = (key: string, patch: Partial<(typeof units)[number]>) =>
    setUnits((current) =>
      current.map((unit) => (unit.key === key ? { ...unit, ...patch } : unit)),
    );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isPending) return;
    setResult(null);
    startTransition(async () => {
      try {
        const saved = await editReservationProducts(
          id,
          {
            units: units.map((unit) => ({
              from: unit.from,
              productId: unit.productId,
              price: Number(unit.price),
            })),
            addOns: Object.fromEntries(
              addOnIds.map((addOnId) => [
                addOnId,
                Number(addOns[addOnId] || 0),
              ]),
            ),
          },
          notify,
        );
        if (saved.error) {
          setResult({ error: true, text: saved.error });
          return;
        }
        // 저장된 순서대로 기존 상품이 됨 (다시 열어 고칠 때 받는 분 카드를 이어받도록)
        setUnits((current) =>
          current.map((unit, index) => ({
            ...unit,
            key: `old-${index}-${Date.now()}`,
            from: index,
          })),
        );
        setOpen(false);
        setResult({
          error: false,
          text: ["저장됐어요 ✓", saved.notice].filter(Boolean).join(" "),
        });
      } catch {
        setResult({
          error: true,
          text: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
        });
      }
    });
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-brand/40 bg-white p-3"
    >
      <p className="text-[14px] font-bold text-ink">🛒 상품·금액 고치기</p>
      <ul className="space-y-2">
        {units.map((unit, index) => (
          <li
            key={unit.key}
            className="grid grid-cols-[1fr_7rem_auto] items-end gap-2 rounded-lg bg-soft p-2.5"
          >
            <label className="block">
              <span className="text-[12px] font-semibold text-sub">
                {index + 1}번 상품
                {unit.from === null
                  ? " (새로 추가 — 받는 분은 아래 '고치기'에서)"
                  : ""}
              </span>
              <select
                value={unit.productId}
                onChange={(event) => {
                  const product = storeProducts.find(
                    (candidate) => candidate.id === event.target.value,
                  );
                  setUnit(unit.key, {
                    productId: event.target.value,
                    price: String(product?.price ?? unit.price),
                  });
                }}
                className={`${inputClass} mt-0.5`}
              >
                {productCategories.map((category) => (
                  <optgroup
                    key={category.id}
                    label={ko.categories[category.id].name}
                  >
                    {[
                      ...category.products,
                      ...storeOnlyProducts.filter(
                        (product) => product.category === category.id,
                      ),
                    ].map((product) => (
                      <option key={product.id} value={product.id}>
                        {formatAdminItemName({
                          productId: product.id,
                          category: product.category,
                          price: product.price,
                        })}
                        {storeOnlyProducts.includes(product)
                          ? " (매장 전용)"
                          : ""}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-sub">
                금액(원)
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                value={unit.price}
                onChange={(event) =>
                  setUnit(unit.key, { price: event.target.value })
                }
                className={`${inputClass} mt-0.5`}
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setUnits((current) =>
                  current.filter((item) => item.key !== unit.key),
                )
              }
              disabled={units.length === 1}
              aria-label={`${index + 1}번 상품 빼기`}
              className="h-10 rounded-lg border border-field bg-white px-3 text-[13px] font-semibold text-body disabled:opacity-40"
            >
              빼기
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          const first = storeProducts[0];
          setUnits((current) => [
            ...current,
            {
              key: `new-${Date.now()}`,
              from: null,
              productId: first.id,
              price: String(first.price),
            },
          ]);
        }}
        className="rounded-lg border border-dashed border-field bg-white px-3 py-2 text-[13px] font-semibold text-brand-dark"
      >
        + 꽃 상품 추가
      </button>

      <div className="rounded-lg bg-soft p-2.5">
        <p className="text-[13px] font-bold text-ink">
          초콜릿·인형·쇼핑백 (수량)
        </p>
        <div className="mt-1 grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
          {addOnIds.map((addOnId) => (
            <label
              key={addOnId}
              className="flex items-center justify-between gap-2 text-[13px] text-body"
            >
              <span>
                {addOnName(addOnId)}{" "}
                <span className="text-sub">
                  {ko.format.price(addOnPrice(addOnId))}
                </span>
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={99}
                value={addOns[addOnId] ?? "0"}
                onChange={(event) =>
                  setAddOns((current) => ({
                    ...current,
                    [addOnId]: event.target.value,
                  }))
                }
                className="w-16 rounded-lg border border-field bg-white px-2 py-1 text-right text-[13px] text-ink"
              />
            </label>
          ))}
        </div>
      </div>

      <p className="flex justify-between border-t-2 border-ink pt-2 text-[15px] font-extrabold text-ink">
        <span>새 합계</span>
        <span>
          {ko.format.price(total)}
          {total !== request.totalPrice && (
            <span className="ml-1 text-[12px] font-semibold text-sub">
              (예전 {ko.format.price(request.totalPrice)})
            </span>
          )}
        </span>
      </p>
      <p className="text-[12px] text-sub">
        상품을 바꿔도 받는 분·메시지는 그대로예요(종류가 바뀌어 그 메시지 방식이
        없으면 &apos;없음&apos;). 이미 받은 금액과 차액은 직접 처리해 주세요.
        노션 표도 같이 고쳐져요.
      </p>
      <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
        <input
          type="checkbox"
          checked={notify}
          onChange={(event) => setNotify(event.target.checked)}
          className="h-4 w-4 accent-brand"
        />
        주문자에게 변경 안내 문자 보내기 (매장 폰으로)
      </label>
      {result?.error && <ErrorText>{result.text}</ErrorText>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setResult(null);
          }}
          className="rounded-lg border border-field bg-white px-4 py-2 text-[13px] font-semibold text-body"
        >
          닫기
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-brand px-4 py-2 text-[13px] font-bold text-white transition hover:bg-brand-dark disabled:bg-disabled"
        >
          {isPending ? "저장 중…" : "고친 내용 저장"}
        </button>
      </div>
    </form>
  );
}
