import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { courierDriverId, DEFAULT_DRIVER_ID, driverLabel, normalizeDriverName, parseDrivers, serializeDrivers, upsertDriver } from "@/lib/drivers";

const secret = (letter: string) => letter.repeat(64);
const make = { id: () => "new-id", secret: () => secret("n") };
const legacy = { phone: "01011112222", secret: secret("a") };

describe("기사님 여러 명 (lib/drivers)", () => {
  it("예전 한 명 형식은 기본 기사님으로 읽고 비밀값도 그대로 (로그인 유지)", () => {
    assert.deepEqual(parseDrivers(legacy), [{ id: DEFAULT_DRIVER_ID, name: "", ...legacy }]);
    assert.deepEqual(parseDrivers(null), []);
    assert.deepEqual(parseDrivers({ phone: "01011112222", secret: "short" }), []);
  });
  it("driverId 없는 예전 배송 기록은 기본 기사님", () => {
    assert.equal(courierDriverId(undefined), DEFAULT_DRIVER_ID);
    assert.equal(courierDriverId({}), DEFAULT_DRIVER_ID);
    assert.equal(courierDriverId({ driverId: "x" }), "x");
  });
  it("추가해도 기존 기사님은 그대로, 저장했다 읽어도 같음", () => {
    const added = upsertDriver(parseDrivers(legacy), { id: null, name: "둘째", phone: "01033334444" }, make);
    assert.equal(added.error, null);
    assert.deepEqual(added.drivers?.map((d) => [d.id, d.phone, d.secret]), [
      [DEFAULT_DRIVER_ID, "01011112222", secret("a")],
      ["new-id", "01033334444", secret("n")],
    ]);
    const saved = JSON.parse(JSON.stringify(serializeDrivers(added.drivers!)));
    assert.deepEqual(parseDrivers(saved), added.drivers);
    // 예전 배포로 되돌려도 기본 기사님은 읽힘
    assert.equal(saved.phone, "01011112222");
    assert.equal(saved.secret, secret("a"));
  });
  it("이름만 고치면 비밀값 유지, 번호를 바꾸면 그 기사님만 새 비밀값", () => {
    const list = parseDrivers(legacy);
    assert.equal(upsertDriver(list, { id: DEFAULT_DRIVER_ID, name: "첫째", phone: "01011112222" }, make).drivers?.[0].secret, secret("a"));
    assert.equal(upsertDriver(list, { id: DEFAULT_DRIVER_ID, name: "첫째", phone: "01099998888" }, make).drivers?.[0].secret, secret("n"));
  });
  it("같은 번호·없는 기사님은 저장 안 함", () => {
    const list = parseDrivers(legacy);
    assert.ok(upsertDriver(list, { id: null, name: "둘째", phone: "01011112222" }, make).error);
    assert.ok(upsertDriver(list, { id: "none", name: "둘째", phone: "01033334444" }, make).error);
  });
  it("이름 정리", () => {
    assert.equal(normalizeDriverName("  홍길동  기사님 "), "홍길동");
    assert.equal(driverLabel("홍길동"), "홍길동 기사님");
    assert.equal(driverLabel(""), "기사님");
  });
});
