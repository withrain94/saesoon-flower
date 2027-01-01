import type { CourierRecord } from "@/types/reservation";

/**
 * 기사님 여러 명 (2027-01-01 사용자 요청) — 배송을 부탁할 때 기사님을 고르고, 문자·기사님 화면·정산을 기사님마다 나눔.
 * 이름·번호는 공개 저장소에 적지 않고 비공개 보관함(server/driverAccess)에 둠.
 */
export type Driver = { id: string; name: string; phone: string; secret: string };

/** 관리자 화면에 넘기는 값 (비밀값 없이) */
export type DriverOption = { id: string; name: string };

/** 한 명만 있을 때부터 쓰던 기사님 — courier.driverId가 없는 예전 기록은 모두 이 기사님 */
export const DEFAULT_DRIVER_ID = "default";
export const DRIVER_NAME_MAX = 20;

export function courierDriverId(courier: Pick<CourierRecord, "driverId"> | undefined): string {
  return courier?.driverId ?? DEFAULT_DRIVER_ID;
}

/** "홍길동 기사님" 또는 "홍길동"으로 적어도 이름만 저장 */
export function normalizeDriverName(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/\s*기사님?$/, "").trim().slice(0, DRIVER_NAME_MAX);
}

export function driverLabel(name: string | undefined): string {
  return name ? `${name} 기사님` : "기사님";
}

function parseDriver(value: unknown): Driver | null {
  if (!value || typeof value !== "object") return null;
  const { id, name, phone, secret } = value as Record<string, unknown>;
  if (typeof id !== "string" || !id || typeof phone !== "string" || typeof secret !== "string" || secret.length < 32) return null;
  return { id, name: typeof name === "string" ? name : "", phone, secret };
}

/** 보관함 파일 읽기 — 새 형식 { drivers: [...] }, 예전 형식 { phone, secret }은 기본 기사님 한 명으로 */
export function parseDrivers(value: unknown): Driver[] {
  if (!value || typeof value !== "object") return [];
  const { drivers } = value as Record<string, unknown>;
  if (Array.isArray(drivers)) return drivers.map(parseDriver).filter((driver): driver is Driver => driver !== null);
  const legacy = parseDriver({ ...value, id: DEFAULT_DRIVER_ID, name: "" });
  return legacy ? [legacy] : [];
}

/** 보관함에 쓸 값 — 예전 배포로 되돌려도 기본 기사님은 들어갈 수 있게 phone·secret도 같이 둠 */
export function serializeDrivers(drivers: Driver[]) {
  const first = drivers.find((driver) => driver.id === DEFAULT_DRIVER_ID) ?? drivers[0];
  return { ...(first ? { phone: first.phone, secret: first.secret } : {}), drivers };
}

/**
 * 기사님 한 명을 더하거나(id = null) 고친 목록. 번호가 바뀌면 그 기사님의 비밀값만 새로 — 예전 기기는 다시 번호를 넣어야 함.
 * 같은 번호가 이미 있거나 없는 기사님이면 error
 */
export function upsertDriver(
  drivers: Driver[],
  input: { id: string | null; name: string; phone: string },
  make: { id: () => string; secret: () => string },
): { drivers: Driver[]; error: null } | { drivers: null; error: string } {
  if (drivers.some((driver) => driver.phone === input.phone && driver.id !== input.id)) {
    return { drivers: null, error: "이미 등록된 기사님 번호예요." };
  }
  if (input.id === null) {
    const id = drivers.length === 0 ? DEFAULT_DRIVER_ID : make.id();
    return { drivers: [...drivers, { id, name: input.name, phone: input.phone, secret: make.secret() }], error: null };
  }
  if (!drivers.some((driver) => driver.id === input.id)) return { drivers: null, error: "기사님을 찾지 못했어요. 새로고침해 주세요." };
  return {
    drivers: drivers.map((driver) =>
      driver.id === input.id
        ? { ...driver, name: input.name, phone: input.phone, secret: driver.phone === input.phone ? driver.secret : make.secret() }
        : driver,
    ),
    error: null,
  };
}
