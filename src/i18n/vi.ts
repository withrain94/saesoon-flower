import {
  BLACKBOARD_MAX_LENGTH,
  ORDER_CLOSE_HOUR,
  ORDER_OPEN_HOUR,
  RIBBON_MAX_LENGTH,
  SAME_DAY_LEAD_HOURS,
} from "@/data/reservationOptions";
import { businessInfo } from "@/data/shop";
import type { Messages } from "./ko";

/** Tiếng Việt — 모양은 ko.ts와 같아야 한다 (시각은 24시간제) */

const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const weekdaysLong = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

export const vi: Messages = {
  htmlLang: "vi",

  format: {
    price: (price) => `${price.toLocaleString("vi-VN")} ₩`,
    priceShort: (price) => `${price.toLocaleString("vi-VN")} ₩`,
    weekdays,
    dateShort: (month, day, weekday) => `${weekdays[weekday]}, ${day}/${month}`,
    dateLong: (month, day, weekday) => `${weekdaysLong[weekday]}, ngày ${day}/${month}`,
    time: (hour) => `${hour}:00`,
    slotShort: (hour) => `${hour}:00`,
    morning: "Buổi sáng",
    afternoon: "Buổi chiều & tối",
    deadline: (dateLong, hour, minute) => `${hour}:${String(minute).padStart(2, "0")} ${dateLong}`,
    itemName: (categoryName, priceLabel) => `${categoryName} ${priceLabel}`,
    unitName: (itemName, unitNo, quantity) => `${itemName} (${unitNo}/${quantity})`,
    listSeparator: " · ",
  },

  common: {
    optional: "Không bắt buộc",
    close: "Thu gọn",
  },

  shop: {
    name: "Saesoon chi nhánh Jeonju Innovation City",
    tagline: "Tiệm hoa tự phục vụ 24 giờ — đặt trước, làm theo yêu cầu và nhận hoa không cần nhân viên.",
  },

  header: {
    siteLink: "Giới thiệu ›",
    lookupLink: "Tra cứu đơn",
    /** 손님 화면 "맨 위로" 버튼 (2027-01-03 사용자 요청) */
    scrollTop: "Lên đầu",
    language: "Ngôn ngữ",
  },

  hero: {
    title: (categoryNames) => `Đặt ${categoryNames}`,
    imageAlt: "Bó hoa của Saesoon",
  },

  categories: {
    bouquet: { name: "Bó hoa", tagline: "Món quà trao tận tay" },
    basket: { name: "Giỏ hoa", tagline: "Món quà trưng bày, ngắm được lâu" },
    orchid: {
      name: "Lan hồ điệp",
      tagline: "Quà gói vải bojagi cho buổi ra mắt hai gia đình",
      popularNote: "Bộ 2 chậu · mỗi bên gia đình một chậu",
      notice: {
        summary: [
          "Không thể chọn giống lan — mỗi mùa giống lan về tiệm lại khác nhau.",
          "Chúng tôi chuẩn bị lan màu trắng.",
          "Nghệ nhân bojagi (vải gói truyền thống Hàn Quốc) hạng 1 chọn màu vải hợp với lan và tự tay gói.",
        ],
        full: [
          "!Mong quý khách thông cảm vì không thể chỉ định giống lan!",
          "Lan hồ điệp\nmỗi mùa lại về những giống khác nhau,",
          "và dù cùng một màu,\ncách xếp lá, số nụ hoa và sắc độ cũng hơi khác nhau.",
          "Vì vậy chúng tôi\nkhông gửi những bông hoa giống hệt nhau như hàng công nghiệp,\nmà hướng đến những chậu lan\nđộc nhất chỉ dành cho hai bạn.",
          "Tuy nhiên! Màu sắc có thể cố định là màu trắng.",
          "Nếu quý khách chọn\nlan hồ điệp trắng mang vẻ trong trẻo, thanh lịch như cô dâu,\nchúng tôi sẽ tận tâm chuẩn bị\nnhững chậu lan chất lượng tốt nhất.",
          "Tại Saesoon,\nmột chuyên gia vừa là florist\nvừa có chứng chỉ nghệ thuật bojagi hạng 1\ntự tay gói hoa.",
          "Màu vải bojagi được chọn\ndựa trên\n- sắc độ của lan trắng\n- độ dài cành hoa\n- độ xòe của lá\nđể mỗi lần đều chuẩn bị\nmàu vải hợp nhất và giàu cảm xúc nhất.",
        ],
      },
    },
    doll: {
      name: "Bó hoa sô-cô-la & thú bông",
      tagline: "Bó hoa thú bông Chiikawa và gói bó hoa đầy sô-cô-la",
      popularNote: "Bó hoa thú bông Chiikawa · bó hoa sô-cô-la Happy Hippo, Ferrero Rocher · cũng có thể thêm riêng thú bông",
      notice: {
        summary: [
          "Nếu để tông màu là “Để tiệm chọn”, chúng tôi sẽ gói theo màu gợi ý của nhân vật hoặc màu trong ảnh.",
          "Hoa có thể hơi khác ảnh tùy mùa và hàng về.",
          "Muốn thêm thú bông hoặc sô-cô-la, hãy chọn ở mục “Thêm sô-cô-la · thú bông” bên dưới.",
        ],
        full: [
          "Bó hoa Chiikawa — màu gợi ý theo nhân vật",
          "Chiikawa — hồng",
          "Hachiware — hoa hồng nhạt + giấy gói xanh dương",
          "Usagi — vàng",
          "Bó hoa sô-cô-la — bó hoa 80.000₩ cắm số sô-cô-la đúng như tên sản phẩm. (Silva Pink: 50 bông hồng Silva Pink + 10 Ferrero Rocher)",
          "Muốn màu khác, hãy chọn ở mục “Tông màu mong muốn” trong đơn hoặc ghi vào “Khác”.",
        ],
      },
    },
    pot: {
      name: "Chậu cây",
      tagline: "Món quà xanh ở bên lâu dài",
      popularNote: "Chậu lan hồ điệp · Ngũ gia bì màu · Giỏ lan hồ điệp",
      notice: {
        summary: [
          "Cây là cây sống nên hình lá, số hoa và kích thước có thể hơi khác ảnh.",
          "Giỏ lan hồ điệp dùng giỏ ngẫu nhiên nên thiết kế có thể khác ảnh.",
          "Bạn có thể gửi kèm ruy băng hoặc thiệp.",
        ],
        full: [
          "Cách chăm sóc",
          "Ngũ gia bì màu — đặt nơi sáng, tránh nắng gắt trực tiếp. Tưới đẫm khi lớp đất mặt khô.",
          "Lan hồ điệp — tưới mỗi tuần một lần. Khi còn gói, kéo nhẹ phần gói bên trong và tưới từng chút; khi đã mở gói, tưới đẫm cho rêu ướt đều.",
          "Đặt lan nơi bán râm, tránh nắng gắt và gió điều hòa. Hoa nở hơn một tháng và sẽ nở lại sau khi rụng.",
          "Giỏ lan được gói bằng giỏ và giấy có sẵn trong ngày nên hình dáng, màu sắc có thể khác ảnh.",
        ],
      },
    },
    xmastree: {
      name: "Cây Giáng sinh",
      tagline: "Đến 28/12 · quà cây xanh mùa lễ",
      popularNote: "Cây Araucaria mini · Túi trắc bách diệp vàng · Trạng nguyên",
      notice: {
        summary: [
          "Chỉ nhận đơn có ngày nhận đến 28/12. (Từ 29/12 mục này sẽ không còn)",
          "Là cây sống nên hình dáng, kích thước và màu lá có thể hơi khác ảnh.",
        ],
        full: [
          "Bắt đầu Giáng sinh với một cây thông nhỏ!",
          "Mùa đông này, tiệm hoa Saesoon chuẩn bị những món quà cây xanh Giáng sinh đặc biệt.",
          "Đồ trang trí Giáng sinh đỏ rực, cây thông mini đáng yêu và túi cây quấn ruy băng thắt lưng ông già Noel!",
          "Chúng tôi chăm chút từ dáng cây, chậu đến từng món trang trí để cả không gian nhỏ cũng ngập tràn không khí Giáng sinh.",
        ],
      },
    },
  },

  products: {
    "bouquet-50000": {
      title: "[Nhẹ nhàng] Nhỏ nhưng xinh",
      points: [
        "Nhỏ cũng được, miễn là chủ yếu dùng hoa chính thật đẹp.",
        "Tôi muốn tặng bó hoa kích thước vừa phải, không gây áp lực.",
        "Tôi muốn dễ mang theo.",
      ],
    },
    "bouquet-60000": {
      title: "TOP2) Bó hoa đúng chất bó hoa",
      points: [
        "Không cần quá to, nhưng muốn người nhận thấy vui khi cầm.",
        "Tôi muốn lưu giữ ngày kỷ niệm thật đẹp.",
        "Hãy làm theo kích thước phổ thông nhất.",
      ],
    },
    "bouquet-70000": {
      title: "TOP5) Chất lượng hơn kích thước",
      points: [
        "Kích thước cơ bản, thêm nhiều hoa đẹp hơn.",
        "Chất lượng quan trọng hơn kích thước.",
        "Mong là không quá nhỏ.",
      ],
    },
    "bouquet-80000": {
      title: "BEST) Đầy đặn hơn một chút",
      points: [
        "Tôi muốn bó hoa trông đầy đặn.",
        "Tôi muốn người nhận thấy vui khi nhận.",
        "Tôi muốn chu đáo hơn thường lệ.",
      ],
    },
    "bouquet-90000": {
      title: "[Kỷ niệm] Đẹp và đầy đặn",
      points: [
        "Tôi muốn dùng hoa đẹp và thật đầy đặn.",
        "Tôi muốn thêm nhiều hoa chính hơn.",
        "Tôi muốn trao một ôm hoa thật lớn.",
      ],
    },
    "bouquet-100000": {
      title: "TOP3) Đây là ngày quan trọng",
      points: [
        "Tôi muốn khiến người ấy xúc động vào ngày kỷ niệm.",
        "Tôi định dùng để cầu hôn.",
        "Hãy chú trọng chất lượng hơn kích thước.",
      ],
    },
    "bouquet-150000": {
      title: "TOP4) Bó hoa lớn",
      points: [
        "Tôi muốn kích thước khiến người nhận phải thốt lên.",
        "Dùng hoa đẹp nhưng trông đầy đặn hơn nữa.",
        "Tôi muốn thử một lần.",
      ],
    },
    "bouquet-200000": {
      title: "[Sự kiện] Bó hoa siêu lớn",
      points: ["Hãy làm thật to.", "Tôi muốn một bó hoa siêu lớn."],
    },
    "bouquet-300000": {
      title: "[Cao cấp] Bó hoa đặc biệt ôm trọn vòng tay",
      points: [
        "Bó hoa đặc biệt làm từ hoa cưới – loại hoa đẹp nhất! (Dùng hoa theo mùa)",
        "Tùy tình hình trong ngày có thể khó làm kịp, nên chúng tôi khuyên quý khách đặt trước.",
        "Tôi muốn một bó hoa thật to và đặc biệt.",
        "Tôi định cầu hôn.",
      ],
    },
    "basket-70000": {
      title: "[Quà thường ngày] Giỏ hoa cơ bản",
      points: ["Kích thước vừa phải, đẹp để tặng không áp lực", "Hợp cho tân gia, quà nhỏ và lời chúc mừng"],
    },
    "basket-80000": {
      title: "TOP3) Giỏ hoa cơ bản đầy đặn hơn",
      points: ["Giỏ hoa cơ bản làm đầy đặn hơn hoặc với tông màu đặc biệt"],
    },
    "basket-100000": {
      title: "BEST) Giỏ hoa sự kiện",
      points: [
        "Kích thước được ưa chuộng cho quà kỷ niệm và sự kiện",
        "Kích thước phổ biến nhất để tặng sinh nhật, người yêu, bố mẹ",
        "Tỷ lệ đẹp để người nhận chụp ảnh",
      ],
    },
    "basket-150000": {
      title: "TOP2) Giỏ hoa sự kiện đầy đặn hơn",
      points: [
        "Giỏ hoa sự kiện làm đầy đặn hơn hoặc với tông màu đặc biệt",
        "Độ đầy đặn phù hợp nhất cho sự kiện, triển lãm, chúc mừng",
      ],
    },
    "basket-200000": {
      title: "[Sự kiện] Giỏ hoa lớn",
      points: ["Kích thước nổi bật tại hội trường, triển lãm, lễ khai trương", "Phong cách thu hút ánh nhìn từ xa"],
    },
    "basket-300000": {
      title: "[Cao cấp] Giỏ hoa lớn đầy đặn",
      points: [
        "Giỏ cỡ lớn được cắm thật đầy đặn",
        "Lượng hoa nhiều hơn hẳn loại lớn",
        "Kích thước ấn tượng cho chụp ảnh và sự kiện",
      ],
    },
    "orchid-120000": {
      title: "Lan hồ điệp gói bojagi cho buổi ra mắt (bộ 2 chậu)",
      points: [
        "Lan hồ điệp trắng thanh lịch + màu vải bojagi (như hồng, xanh tượng trưng cô dâu chú rể) do nhà thiết kế chọn",
        "Bộ 2 chậu để tặng mỗi bên gia đình một chậu",
        "Miễn phí giao đến các nhà hàng ra mắt ở Jeonju như Honamgak, Gung, Gogungdam",
        "Gói hai lớp, có thể giữ nguyên lớp gói và chăm sóc sau khi tặng",
      ],
    },
    "doll-chiikawa": {
      title: "[Hồng] Lời tỏ tình hồng của Chiikawa",
      name: "Bó hoa Chiikawa",
      points: [
        "Thú bông Chiikawa nằm giữa những bông hoa — nhìn là tan chảy.",
        "Gói gợi ý: hồng — hợp nhất với Chiikawa nhút nhát.",
        "Hoa có thể héo nhưng thú bông còn mãi, món quà được nhớ lâu.",
      ],
    },
    "doll-hachiware": {
      title: "[Hồng nhạt · Xanh] Lời cổ vũ xanh trời của Hachiware",
      name: "Bó hoa Hachiware",
      points: [
        "Hachiware luôn lạc quan và ấm áp, gửi trao lời cổ vũ của bạn.",
        "Gợi ý: hoa hồng nhạt với giấy gói xanh — đúng màu tai Hachiware.",
        "Hợp làm quà sinh nhật, thi đỗ hay động viên.",
      ],
    },
    "doll-usagi": {
      title: "[Vàng] Tiếng “Ura!” vàng rực của Usagi",
      name: "Bó hoa Usagi",
      points: [
        "Usagi tinh nghịch khiến người nhận bật cười ngay khi thấy.",
        "Gói gợi ý: vàng — tươi sáng và vui nhộn.",
        "Hợp làm quà tốt nghiệp, chúc mừng hay đổi tâm trạng.",
      ],
    },
    "doll-trio": {
      title: "[Bộ ba] Đủ cả ba bạn Chiikawa",
      name: "Bó hoa bộ ba Chiikawa",
      points: [
        "Chiikawa, Hachiware và Usagi cùng tụ họp trong một bó hoa.",
        "Fan nào thấy cũng phải hét lên — bó hoa sinh ra để chụp ảnh.",
        "Tặng cả nhóm bạn yêu thích một lần vào sinh nhật hay ngày kỷ niệm.",
      ],
    },
    "doll-hachiware-snack": {
      title: "[Xanh] Hachiware ơi, mang đồ ăn vặt chưa?",
      name: "Bó hoa Hachiware kèm đồ ăn vặt",
      points: [
        "Hachiware cùng sô-cô-la Happy Hippo và Ferrero Rocher, cắm xen giữa những bông hoa.",
        "Gợi ý: giấy gói xanh với hoa hồng nhạt và xanh trời — đúng màu Hachiware.",
        "Vừa có hoa vừa có quà vặt — hợp tặng sinh nhật, cổ vũ hay cảm ơn.",
      ],
    },
    "doll-trio-celebrate": {
      title: "[Đầy đặn, Kem · Vàng] Cả ba cùng đến chúc mừng",
      name: "Bó hoa chúc mừng bộ ba Chiikawa",
      points: [
        "Nhiều hoa hơn và đầy đặn hơn bó hoa bộ ba 90.000 won.",
        "Chiikawa, Hachiware và Usagi cùng chúc mừng giữa những bông hoa vàng và màu kem.",
        "Gợi ý: giấy gói màu kem với hoa vàng và trắng — tươi sáng, ấm áp.",
        "Hợp cho những ngày muốn chúc mừng thật lớn như tốt nghiệp, sinh nhật hay thi đỗ.",
      ],
    },
    "doll-trio-graduation": {
      title: "[Kem · Vàng] Cả ba cùng đến mừng tốt nghiệp!",
      name: "Bó hoa tốt nghiệp bộ ba Chiikawa",
      points: [
        "Chiikawa, Hachiware và Usagi cùng đến chúc mừng ngày tốt nghiệp.",
        "Giấy gói màu kem với hồng vàng, đồng tiền, cúc họa mi và cẩm chướng, thắt ruy băng vàng.",
        "Bó hoa chính trong poster mùa tốt nghiệp của Saesoon.",
      ],
    },
    "doll-choco-hippo15": {
      title: "[Hồng] Bó hoa hồng ngọt ngào với 15 Happy Hippo",
      name: "Bó hoa sô-cô-la 15 Happy Hippo",
      points: [
        "Bó hoa 80.000₩ cắm thêm 15 Kinder Happy Hippo.",
        "Giấy gói hồng, đáng yêu và ngọt ngào.",
        "Hợp làm quà sinh nhật, kỷ niệm hay tỏ tình.",
      ],
    },
    "doll-choco-hippo20": {
      title: "[Vàng] Bó hoa nắng ấm với 20 Happy Hippo",
      name: "Bó hoa sô-cô-la 20 Happy Hippo",
      points: [
        "Bó hoa 80.000₩ cắm đầy 20 Kinder Happy Hippo.",
        "Tông vàng và đào, tươi sáng và ấm áp.",
        "Hợp làm quà tốt nghiệp, thi đỗ hay cổ vũ.",
      ],
    },
    "doll-choco-ferrero10": {
      title: "[Kem] Bó hoa ánh vàng nhẹ nhàng với 10 Ferrero Rocher",
      name: "Bó hoa sô-cô-la 10 Ferrero Rocher",
      points: [
        "Bó hoa 80.000₩ cắm thêm 10 Ferrero Rocher.",
        "Giấy gói màu kem với hoa vàng, trắng — nhẹ nhàng, sang trọng.",
        "Phù hợp nếu bạn tặng bó hoa sô-cô-la lần đầu.",
      ],
    },
    "doll-choco-ferrero15": {
      title: "[Vàng] Bó hoa vàng lấp lánh với 15 Ferrero Rocher",
      name: "Bó hoa sô-cô-la 15 Ferrero Rocher",
      points: [
        "Bó hoa 80.000₩ cắm 15 Ferrero Rocher lấp lánh ánh vàng.",
        "Hòa cùng hoa vàng, rực rỡ và đầy đặn.",
        "Hợp làm quà tốt nghiệp, thăng chức, chúc mừng.",
      ],
    },
    "doll-choco-ferrero20": {
      title: "[Đầy đặn] Bó hoa vàng rực với 20 Ferrero Rocher",
      name: "Bó hoa sô-cô-la 20 Ferrero Rocher",
      points: [
        "Bó hoa 80.000₩ cắm đầy 20 Ferrero Rocher.",
        "Kích thước nổi bật ngay khi nhận.",
        "Hợp cho những dịp chúc mừng, sự kiện đặc biệt.",
      ],
    },
    "doll-choco-silvapink": {
      title: "[Cao cấp] 50 hồng Silva Pink + 10 Ferrero Rocher",
      name: "Bó hoa 50 hồng Silva Pink & Ferrero Rocher",
      points: [
        "50 bông hồng Silva Pink bồng bềnh kèm 10 Ferrero Rocher.",
        "Một ôm hồng ngập tràn, đáng nhớ thật lâu.",
        "Hợp cho cầu hôn, kỷ niệm và những ngày đặc biệt.",
      ],
    },
    "pot-schefflera": {
      title: "[Lá sáng] Chậu ngũ gia bì màu",
      name: "Chậu ngũ gia bì màu",
      points: [
        "Ý nghĩa: may mắn, chân thật",
        "Lá đốm vàng xanh tỏa rộng làm sáng không gian. Dễ chăm, hợp cả người mới trồng cây.",
        "Phù hợp: khai trương, chuyển nhà, thăng chức, tân gia, bàn làm việc",
      ],
    },
    "pot-orchid-pot-pink": {
      title: "[Hạnh phúc trọn vẹn] Chậu lan hồ điệp",
      name: "Chậu lan 'Hạnh phúc trọn vẹn'",
      points: [
        "Ý nghĩa: hạnh phúc bay đến như cánh bướm",
        "Lan hồ điệp hồng đầy nụ và hoa.",
        "Kích thước: khoảng rộng 30cm × cao 65cm",
        "Phù hợp: thăng chức, nhậm chức, khai trương, quà trưng lâu ở văn phòng, cửa hàng",
        "Màu hoa, số bông và hình dáng chậu tùy theo lan nhập về lúc đó. Nếu muốn màu cụ thể, vui lòng hỏi cửa hàng trước.",
      ],
    },
    "pot-orchid-pot-white": {
      title: "[Lòng biết ơn] Chậu lan hồ điệp",
      name: "Chậu lan 'Lòng biết ơn'",
      points: [
        "Ý nghĩa: hạnh phúc bay đến như cánh bướm",
        "Lan hồ điệp cánh trắng điểm tím.",
        "Kích thước: khoảng rộng 20cm × cao 60cm",
        "Phù hợp: thăng chức, nhậm chức, khai trương, quà cho người bạn biết ơn",
        "Màu hoa, số bông và hình dáng chậu tùy theo lan nhập về lúc đó. Nếu muốn màu cụ thể, vui lòng hỏi cửa hàng trước.",
      ],
    },
    "pot-orchid-pot-classic": {
      title: "[Tấm lòng trân trọng] Chậu lan hồ điệp",
      name: "Chậu lan 'Tấm lòng trân trọng'",
      points: [
        "Ý nghĩa: hạnh phúc bay đến như cánh bướm",
        "Hoa hồng đậm kèm lá xanh tươi.",
        "Kích thước: khoảng rộng 20cm × cao 55cm",
        "Phù hợp: thăng chức, thuyên chuyển, khai trương — cảm ơn sự nỗ lực của ai đó",
        "Màu hoa, số bông và hình dáng chậu tùy theo lan nhập về lúc đó. Nếu muốn màu cụ thể, vui lòng hỏi cửa hàng trước.",
      ],
    },
    "pot-orchid-pink": {
      title: "[Hồng] Giỏ lan hồ điệp",
      name: "Giỏ lan hồ điệp hồng",
      points: [
        "Ý nghĩa: hạnh phúc bay đến",
        "Lan hồ điệp hồng rực rỡ đặt trong giỏ mây.",
        "Phù hợp: sinh nhật, thăng chức, khai trương, quà cảm ơn bố mẹ, thầy cô",
        "Giỏ ngẫu nhiên nên thiết kế có thể khác ảnh.",
      ],
    },
    "pot-orchid-white": {
      title: "[Trắng] Giỏ lan hồ điệp thiên nga",
      name: "Giỏ lan hồ điệp trắng",
      points: [
        "Ý nghĩa: hạnh phúc bay đến — lan trắng còn mang ý nghĩa tinh khiết và kính trọng.",
        "Lan hồ điệp trắng thanh nhã như thiên nga trong giỏ mây, gói bằng túi trong suốt có quai.",
        "Phù hợp: thăng chức, nhậm chức, khai trương, quà cảm ơn, tân gia",
        "Giỏ ngẫu nhiên nên thiết kế có thể khác ảnh.",
      ],
    },
    "xmastree-araucaria": {
      title: "Cây Araucaria mini",
      name: "Cây Araucaria mini",
      points: [
        "Cành xanh xếp tầng xinh xắn kèm đồ trang trí Giáng sinh.",
        "Chậu trắng sọc đỏ mang không khí Giáng sinh cổ điển.",
      ],
    },
    "xmastree-cypress": {
      title: "Túi trắc bách diệp vàng",
      name: "Túi trắc bách diệp vàng",
      points: [
        "Lá xanh non tươi mát và hương chanh dịu nhẹ!",
        "Món quà cây Giáng sinh gói ruy băng thắt lưng ông già Noel đáng yêu.",
      ],
    },
    "xmastree-poinsettia-mini": {
      title: "Trạng nguyên mini (10–15cm)",
      name: "Trạng nguyên mini",
      points: [
        "Cây trạng nguyên đỏ đặc trưng Giáng sinh, cỡ mini vừa lòng bàn tay.",
        "Gói giấy xanh kèm thẻ Merry Christmas, món quà nhỏ dễ thương.",
      ],
    },
    "xmastree-poinsettia-gift": {
      title: "Trạng nguyên quà tặng (15–20cm)",
      name: "Trạng nguyên quà tặng",
      points: [
        "Lá đỏ sum suê mang không khí cuối năm ngập tràn.",
        "Cỡ quà tặng với giấy gói xanh, ruy băng đỏ và thẻ Giáng sinh.",
      ],
    },
  },

  events: {
    institutePromotion: {
      calendarLabel: "Lễ TC",
      shortTitle: (term) => `Lễ thăng chức khóa ${term}`,
      title: (term) => `Lễ thăng chức khóa ${term} – Viện Phát triển Nhân lực Chính quyền Địa phương`,
      highlights: [
        "Cán bộ từ khắp cả nước tập trung về Wanju, nhiều người đến từ xa nên giỏ hoa đặc biệt được ưa chuộng.",
        "Tặng kèm miễn phí thẻ cắm (topper) chúc mừng thăng chức.",
        "Giờ nhận hoa là 8:00 sáng.",
      ],
      forEventYes: "Đúng, cho lễ thăng chức",
      forEventHint: "Hoa cho lễ thăng chức được tặng kèm thẻ cắm thăng chức miễn phí.",
      topperTitle: "🎓 Thẻ cắm thăng chức (miễn phí)",
      topperDescription:
        "Nhập tên hoặc tên nhóm của người tặng hoa để in lên thẻ cắm. Nếu để trống, tiệm sẽ liên hệ với quý khách.",
    },
    instituteLongCourse: {
      calendarLabel: "Lễ BG",
      shortTitle: () => "Lễ bế giảng khóa dài hạn",
      title: () => "Lễ bế giảng khóa dài hạn – Viện Phát triển Nhân lực Chính quyền Địa phương",
      highlights: [
        "Tặng kèm miễn phí thẻ cắm (topper) chúc mừng hoàn thành khóa học.",
        "Mỗi khóa có thẻ cắm khác nhau, vui lòng ghi rõ khóa học đã hoàn thành trong đơn.",
        "Giờ nhận hoa là 8:00 sáng.",
      ],
      forEventYes: "Đúng, cho lễ bế giảng",
      forEventHint: "Hoa cho lễ bế giảng được tặng kèm thẻ cắm miễn phí.",
      topperTitle: "🎓 Thẻ cắm bế giảng (miễn phí)",
      topperDescription:
        "Mỗi khóa có thẻ cắm khác nhau, vui lòng nhập khóa học đã hoàn thành và tên hoặc tên nhóm của người tặng hoa để in lên thẻ cắm.",
    },
    pepero: {
      calendarLabel: "Pepero Day",
      shortTitle: () => "Pepero Day",
      title: () => "Pepero Day 11 tháng 11",
      highlights: [
        "Quý khách có thể thêm sô-cô-la ngay trong đơn đặt hoa.",
        "Tiệm sẽ gói hoa và sô-cô-la cùng nhau.",
        "Khung giờ được ưa chuộng có thể hết sớm, vui lòng đặt trước.",
      ],
    },
    christmasEve: {
      calendarLabel: "Đêm Noel",
      shortTitle: () => "Đêm Giáng sinh",
      title: () => "Đêm Giáng sinh 24 tháng 12",
      highlights: [
        "Hoa bó, giỏ hoa mang không khí cuối năm ấm áp.",
        "Quý khách có thể thêm sô-cô-la ngay trong đơn đặt hoa.",
        "Khung giờ được ưa chuộng có thể hết sớm, vui lòng đặt trước.",
      ],
    },
    christmas: {
      calendarLabel: "Noel",
      shortTitle: () => "Giáng sinh",
      title: () => "Giáng sinh 25 tháng 12",
      highlights: [
        "Hoa bó, giỏ hoa mang không khí cuối năm ấm áp.",
        "Quý khách có thể thêm sô-cô-la ngay trong đơn đặt hoa.",
        "Khung giờ được ưa chuộng có thể hết sớm, vui lòng đặt trước.",
      ],
    },
  },

  eventBanner: {
    ariaLabel: "Đặt hoa cho ngày đặc biệt",
    book: (categoryName) => `Đặt ${categoryName.toLowerCase()}`,
    later: "Lịch tiếp theo",
    bookShort: "Đặt",
    dateNote: (date) => `Bấm nút bên dưới, ngày nhận hoa sẽ được đặt là ${date}.`,
    notForEvent: "Không phải hoa cho buổi lễ tại Học viện?",
    otherDate: "Đặt cho ngày khác",
    deadline: (deadline) => `Vui lòng đặt trước ${deadline}.`,
  },

  categoryEntry: {
    ariaLabel: "Loại sản phẩm",
    title: "Quý khách muốn đặt gì?",
    subtitle: "Có thể chọn nhiều loại và đặt cùng một lúc.",
    photoAlt: (name) => `Ảnh mẫu ${name.toLowerCase()}`,
    count: (count) => `Đã chọn ${count}`,
    startingFrom: (price) => `Từ ${price}`,
  },

  naverBanner: {
    ariaLabel: "Naver Booking",
    title: "Thanh toán bằng Naver Pay?",
    description: "Đặt trực tiếp trên Naver Booking, không cần điền đơn.",
    linkAria: (name) => `${name} trên Naver Booking`,
  },

  sectionTabs: {
    items: "Chọn hoa",
    dateTime: "Ngày giờ",
    reserve: "Gửi đơn",
  },

  productSection: {
    heading: "Chọn sản phẩm muốn đặt",
    subtitle: (categoryNames) => `Có thể chọn ${categoryNames} và đặt cùng một lúc.`,
    error: "Vui lòng chọn ít nhất 1 sản phẩm.",
    tabsAria: "Loại sản phẩm",
    listAria: (name) => `Danh sách ${name.toLowerCase()}`,
    sortPrice: "Theo giá",
    graduationPickBadge: "🎓 Gợi ý tốt nghiệp",
    sortRank: "Phổ biến",
    popular: (labels) => `Giá được chọn nhiều: ${labels}`,
    photoNote: "* Không thể làm giống hệt ảnh. Vui lòng xem ảnh để tham khảo màu sắc và kích thước.",
    moreSite: (name) => `📷 Xem thêm ảnh · mô tả ${name.toLowerCase()}`,
    moreSiteSub: "Xem sản phẩm thực tế trên trang giới thiệu Saesoon",
    nextCategory: (name) => `Xem cả ${name.toLowerCase()}`,
  },

  notice: {
    title: "Vui lòng đọc kỹ!",
    showFull: "Xem toàn bộ lưu ý",
    hideFull: "Thu gọn lưu ý",
  },

  productOption: {
    photoToggle: (name, open) => `${open ? "Thu gọn" : "Xem thêm"} ảnh ${name}`,
    coverAlt: (name) => `Ảnh chính ${name}`,
    photoCount: (count) => `${count} ảnh`,
    photoAlt: (name, index) => `Ảnh thực tế ${name} ${index}`,
    morePhotos: "Xem thêm ảnh",
    morePhotosSub: "Đến trang giới thiệu Saesoon",
    quantity: (name) => `Số lượng ${name}`,
    decrease: (name) => `Bớt ${name}`,
    increase: (name) => `Thêm ${name}`,
    /** 상품 제목 위·사진 위 표시 (data/products의 highlight) */
    highlight: { best: "👑 BEST", pick: "👍 Gợi ý" },
    /** 상품 딱지 (data/products의 sticker) — freeDelivery는 전주 전 지역 10만원 이상 무료배송 기준과 같음 */
    sticker: { freeDelivery: "🚚 Miễn phí giao hàng toàn Jeonju!", easyGift: "💝 Quà tặng nhẹ nhàng" },
  },

  dateTime: {
    headingDate: "Ngày",
    headingTime: "Chọn giờ",
    sameDayRule: `Đặt trong ngày cần đặt trước giờ nhận ít nhất ${SAME_DAY_LEAD_HOURS} tiếng.`,
    closeRule: `Sau ${ORDER_CLOSE_HOUR}:00, không thể đặt các khung giờ đến ${ORDER_OPEN_HOUR}:00 sáng hôm sau (Thứ Bảy·Chủ Nhật·ngày lễ: đến 12:00 trưa).`,
    noSameDay: (dates: string) => `Ngày ${dates} không nhận đặt trong ngày. Vui lòng đặt trước ít nhất 1 ngày.`,
    errorDate: "Vui lòng chọn ngày nhận.",
    errorTime: "Vui lòng chọn giờ nhận.",
    forEventFirst: "Vui lòng trả lời câu hỏi bên trên trước, rồi chọn giờ nhận.",
    errorForEvent: "Vui lòng chọn hoa cho buổi lễ hay đặt hoa thông thường.",
    eventQuick: "Chọn nhanh ngày đặc biệt",
    pickDateFirst: "Chọn ngày trước để xem các giờ còn trống.",
    eventSlots: (shortTitle) => `Giờ ${shortTitle}`,
    prevMonth: "Tháng trước",
    nextMonth: "Tháng sau",
    today: "Hôm nay",
    dayAria: (month, day, label, isToday) =>
      `Ngày ${day} tháng ${month}${label ? `, ${label}` : ""}${isToday ? ", hôm nay" : ""}`,
  },

  reserve: {
    heading: "Nhập thông tin đặt hoa",
    ordererName: "Tên người đặt",
    ordererNamePlaceholder: "Vui lòng nhập tên",
    ordererPhone: "Số điện thoại người đặt",
    phonePlaceholder: "010-0000-0000 hoặc +84 00 000 0000",
    phoneTitle: "Vui lòng kiểm tra số điện thoại. (VD: 010-1234-5678 / +84 90 123 4567)",
    prefilled: "Đã điền sẵn theo lần đặt trước. Vui lòng sửa nếu khác.",
    prefilledForget: "Xóa",
  },

  draft: {
    title: "Bạn có đơn đặt đang làm dở",
    body: "Bạn có thể tiếp tục với nội dung đã chọn.",
    resume: "Tiếp tục",
    discard: "Làm lại từ đầu",
  },

  chocolate: {
    title: "Thêm sô-cô-la · thú bông",
    description: "Vị ngọt và sự dễ thương gửi kèm bó hoa — quý khách muốn bao nhiêu cũng được.",
    /** 초콜릿 칸 안 인형 단품 묶음 제목 (2026-11-17) */
    dollHeading: "Thú bông Chiikawa",
    /** "함께?" 창에서 인형 아래 초콜릿 묶음 제목 */
    chocolateHeading: "Sô-cô-la",
    photoAlt: (name) => `Ảnh ${name}`,
    prompt: {
      title: "Quý khách có muốn thêm sô-cô-la hoặc thú bông không?",
      description: "Sô-cô-la chỉ từ 1.500 KRW, thú bông Chiikawa 8.000 KRW. Tiệm sẽ gói cùng với hoa.",
      submitWithout: "Không cần, đặt như vậy",
      submitWith: (count) => `Đặt kèm ${count} món`,
      close: "Đóng",
    },
    items: {
      "happyhippo-1": { name: "Happy Hippo × 1", note: "Bánh Kinder Happy Hippo rất được yêu thích." },
      "ferrero-1": { name: "Ferrero Rocher × 1", note: "Gói sẵn trên que để cắm vào bó hoa." },
      "kinderjoy-1": { name: "Kinder Joy × 1", note: "Có đồ chơi bên trong, hợp làm quà cho trẻ em." },
      "happyhippo-10": { name: "Happy Hippo × 10", note: "Gợi ý cho dịp đặc biệt — cắm kèm 10 cái." },
      "ferrero-10": { name: "Ferrero Rocher × 10", note: "Gợi ý cho dịp đặc biệt — cắm kèm 10 cái." },
      shoppingbag: { name: "Túi xách đựng bó hoa", note: "Dễ mang theo và có thể đặt đứng." },
      "doll-chiikawa": { name: "Thú bông Chiikawa", note: "Cắm cùng hoa trong bó hoa." },
      "doll-hachiware": { name: "Thú bông Hachiware", note: "Cắm cùng hoa trong bó hoa." },
      "doll-usagi": { name: "Thú bông Usagi", note: "Cắm cùng hoa trong bó hoa." },
      "dollset-chiikawa": { name: "Thú bông Chiikawa + 2 trái tim len", note: "Cắm thú bông cùng 2 trái tim len đỏ vào bó hoa." },
      "dollset-hachiware": { name: "Thú bông Hachiware + 2 trái tim len", note: "Cắm thú bông cùng 2 trái tim len đỏ vào bó hoa." },
      "dollset-usagi": { name: "Thú bông Usagi + 2 trái tim len", note: "Cắm thú bông cùng 2 trái tim len đỏ vào bó hoa." },
    },
    bag: {
      badge: "Mua kèm",
      points: [
        "Túi trong suốt vừa vặn với bó hoa",
        "Tiện mang đi và bảo quản — hoa không bị dập",
        "Có thể đặt đứng, tiện khi để trong xe hoặc ở nhà hàng",
      ],
    },
  },

  summary: {
    items: "Sản phẩm đã chọn",
    itemsEmpty: "Vui lòng chọn sản phẩm",
    schedule: "Ngày giờ",
    scheduleEmpty: "Vui lòng chọn ngày và giờ",
    total: (count) => `Tổng ${count} sản phẩm`,
  },

  color: {
    label: "Tông màu mong muốn",
    options: {
      auto: "Để tiệm chọn",
      bright: "Tươi sáng",
      anniversary: "Hợp ngày kỷ niệm",
      pink: "Tông hồng",
      warm: "Tông ấm",
      soft: "Tông nhẹ nhàng",
      other: "Khác",
    },
    otherAria: "Nhập tông màu mong muốn",
    otherPlaceholder: "Mô tả tông màu quý khách muốn",
  },

  receive: {
    title: "Cách nhận hoa",
    methods: {
      pickup: { label: "Nhận tại tiệm", description: "Saesoon Jeonju Innovation City" },
      delivery: { label: "Giao hàng", description: "Giao đến địa chỉ quý khách muốn" },
    },
    feeTitle: "Phí giao hàng tính theo khoảng cách đến địa chỉ giao. Khi bạn nhập địa chỉ ở mục người nhận, phí sẽ hiện ngay ở ô phí giao hàng bên dưới.",
    freeRules: {
      institute: (price) =>
        `Các cơ quan như Viện Phát triển Nhân lực Chính quyền Địa phương, Cục Phát triển Nông thôn, Viện Khoa học Nông nghiệp Quốc gia và số 77 Gijiro: miễn phí giao hàng cho đơn từ ${price}`,
      nearby: (price) => `Iseo-myeon, Jeonju Innovation City, Manseong-dong: miễn phí giao hàng cho đơn từ ${price}`,
      jeonju: (price) => `Toàn bộ Jeonju: miễn phí giao hàng cho đơn từ ${price}`,
    },
    feeContact: "Phí giao hàng được thanh toán cùng đơn khi đặt.",
    nightSurcharge: (evening, morning) =>
      `Nhận hàng lúc 6–7 giờ tối phụ thu ${evening}, lúc 8 giờ sáng phụ thu ${morning}, và vẫn tính phí giao hàng dù đủ điều kiện miễn phí (trừ giao đến cơ quan, trường học).`,
    freeTitle: "Điều kiện miễn phí giao hàng — vui lòng xem trước khi chọn cách nhận",
    ruleMet: "Miễn phí giao",
    ruleShort: (price) => `Thêm ${price} để được miễn phí`,
    currentTotal: (price) => `Số tiền hiện tại: ${price}`,
    pickupFree: "Nhận tại cửa hàng không mất phí giao hàng.",
    addressGuide: "Vui lòng nhập địa chỉ giao bó hoa · giỏ hoa ở mục 'Người nhận' bên dưới.",
  },

  deliveryQuote: {
    title: "Phí giao hàng",
    intro: "Phí giao hàng tính theo khoảng cách từ cửa hàng. Phí tự hiện khi bạn nhập địa chỉ, ngày và giờ, và được thanh toán cùng đơn khi đặt.",
    tableLine: (rows, perKm, redDay) =>
      `Theo khoảng cách từ cửa hàng (ngày thường): ${rows} · trên 17km: +${perKm} mỗi km · cuối tuần & ngày lễ: +${redDay}`,
    tableRow: (km, price) => `đến ${km}km ${price}`,
    legKm: (km) => `khoảng ${km}km`,
    pickupLabel: "Giờ lấy hàng (lúc tài xế đến cửa hàng lấy hoa)",
    pickupOption: (time, minutesBefore) =>
      `${time} — trước giờ nhận ${minutesBefore >= 60 ? `${Math.floor(minutesBefore / 60)} giờ` : ""}${minutesBefore % 60 ? ` ${minutesBefore % 60} phút` : ""}`,
    pickupNote: "Phải sớm hơn giờ nhận ít nhất 1 tiếng. Phí được tính theo giờ lấy hàng này, không phải giờ nhận.",
    noPickupOptions: "Hiện không có giờ lấy hàng phù hợp. Vui lòng chọn giờ nhận muộn hơn.",
    needSchedule: "Vui lòng chọn ngày và giờ nhận trước.",
    needAddress: "Vui lòng nhập địa chỉ giao hàng ở mục người nhận bên dưới trước.",
    calculate: "Tính phí giao hàng",
    calculating: "Đang tính…",
    legFree: "Miễn phí giao hàng",
    storeCovered: (quick: string, covered: string) =>
      `Vì quãng đường xa nên có phụ phí giao hàng. Saesoon hỗ trợ một phần. (Saesoon trả ${covered} trong phí ${quick})`,
    total: (price) => `Tổng phí giao hàng ${price}`,
    payTotal: (items, fee, total) => `Thanh toán: sản phẩm ${items} + phí giao ${fee} = ${total}`,
    estimated: "Đơn đặt xa hơn 14 ngày nên đây là số tiền ước tính theo thời điểm hiện tại.",
    stale: "Địa chỉ, thời gian hoặc sản phẩm đã thay đổi. Vui lòng tính lại phí giao hàng.",
    failed: "Không tính được phí giao hàng. Nếu đặt ngay, cửa hàng sẽ nhắn tin báo phí giao hàng.",
    addressNotFound: (address) => `Không tìm thấy địa chỉ '${address}'. Vui lòng chọn lại bằng [Tìm địa chỉ].`,
    busy: "Vui lòng thử lại sau giây lát.",
    needQuote: "Vui lòng bấm [Tính phí giao hàng] trước.",
    pickupInvalid: "Vui lòng chọn lại giờ lấy hàng (sớm hơn giờ nhận ít nhất 1 tiếng và sau 30 phút kể từ bây giờ).",
    changed: (price) => `Phí giao hàng đã được tính lại thành ${price}. Vui lòng kiểm tra rồi đặt lại.`,
    testBadge: "🧪 Giá từ máy chủ thử nghiệm (không phải giá thật)",
  },

  orchidDelivery: {
    title: "Cách nhận lan hồ điệp",
    restaurantTitle: "Nhà hàng giao lan",
    restaurantFree: "Miễn phí giao đến nhà hàng trong Jeonju",
    restaurant: "Nhà hàng",
    restaurantOther: "Khác (tự nhập)",
    restaurantOtherPlaceholder: "Tên nhà hàng hoặc địa chỉ giao",
    reservationName: "Tên đặt bàn tại nhà hàng",
    reservationNameOptional: "Tên đặt bàn tại nhà hàng (chỉ khi là nhà hàng)",
    reservationNamePlaceholder: "Tên dùng khi đặt bàn",
    timeNote: "Chúng tôi sẽ giao để lan đến nhà hàng đúng ngày giờ quý khách đã chọn.",
    describePickup: "Nhận tại tiệm",
    describeRestaurant: (restaurant, reservationName) => `Giao đến ${restaurant}${reservationName ? ` · tên đặt bàn ${reservationName}` : ""}`,
  },

  restaurants: {
    호남각: "Honamgak (호남각)",
    궁: "Gung (궁)",
    고궁담: "Gogungdam (고궁담)",
  },

  recipient: {
    topperMessagePrompt: {
      title: "Thẻ cắm (topper) đã có lời chúc mừng!",
      body: "Bạn vẫn muốn thêm lời nhắn nữa chứ? Quá nhiều lời nhắn sẽ làm thiết kế hoa trông rối mắt.",
      keepNone: "Không cần lời nhắn",
      addAnyway: "Vẫn thêm lời nhắn",
    },
    title: "Người nhận · lời nhắn",
    guide: "Bó hoa kèm thẻ lời nhắn in sẵn, giỏ hoa có chữ trên ruy băng hoặc bảng đen nhỏ, lan hồ điệp dùng bảng đen nhỏ.",
    empty: "Chọn sản phẩm để nhập người nhận và lời nhắn.",
    bulkAria: "Đổi người nhận · lời nhắn cho tất cả",
    allSame: "Tất cả giống nhau",
    allSameDescription: "Chỉ nhập một lần",
    allSeparate: "Nhập riêng từng cái",
    allSeparateDescription: "Nhập cho mỗi sản phẩm",
    mixed: "Một số sản phẩm đang được nhập riêng. Nhấn nút để áp dụng cho tất cả.",
    recipientTitle: "Người nhận",
    sameRecipient: "Giống sản phẩm trước",
    sameAsOrderer: "Giống người đặt",
    ordererEmpty: "Vui lòng nhập tên và số điện thoại người đặt ở trên trước",
    deliveryRequired: "Khi giao hàng, vui lòng nhập đủ tên, số điện thoại và địa chỉ người nhận.",
    nameAria: "Tên người nhận",
    namePlaceholder: "Tên người nhận (nếu người khác nhận)",
    namePlaceholderDelivery: "Tên người nhận",
    phoneAria: "Số điện thoại người nhận",
    phonePlaceholder: "SĐT người nhận 010-0000-0000",
    addressAria: "Địa chỉ giao hàng",
    addressPlaceholder: "Địa chỉ giao hàng (dùng [Tìm địa chỉ])",
    addressDetailAria: "Địa chỉ chi tiết",
    addressDetailPlaceholder: "Địa chỉ chi tiết (tòa nhà, tầng, số phòng)",
    addressDetailHint: "Chọn địa chỉ bằng [Tìm địa chỉ], sau đó ghi số tòa nhà/phòng ở ô bên dưới. (Để trống nếu không có)",
    addressSearch: "🔍 Tìm địa chỉ",
    addressSearchTitle: "Tìm địa chỉ tên đường (Hàn Quốc)",
    addressSearchClose: "Đóng",
    addressSearchHint: "Chọn địa chỉ bằng [Tìm địa chỉ], sau đó ghi tiếp số tòa nhà/phòng.",
    addressSearchFailed: "Không mở được ô tìm địa chỉ. Vui lòng tự nhập địa chỉ.",
    messageTitle: "Lời nhắn",
    sameMessage: (categoryName) => `Giống lời nhắn ${categoryName.toLowerCase()} trước`,
    describeEmpty: "Chưa nhập (người đặt tự nhận)",
    copiedEmptyDelivery: "Vui lòng điền người nhận ở sản phẩm phía trên trước",
  },

  topper: {
    forEventQuestion: (title) => `Hoa này dành cho ${title} phải không?`,
    forEventNo: "Không, đặt hoa thông thường",
    forEventYesSub: (time) => `Nhận lúc ${time}`,
    forEventNoSub: (from, to) => `Chọn giờ như bình thường ${from}–${to}`,
    senderAria: "Tên hoặc tên nhóm của người tặng trên thẻ cắm",
    senderPlaceholder: "Tên hoặc nhóm người tặng (VD: 총무과 일동)",
    senderWarning: "⚠️ Không phải tên · chức vụ của người nhận hoa!",
    describe: (sender, course = "") => `Thẻ cắm · ${[course, sender].filter(Boolean).join(" · ") || "Chưa nhập (tiệm sẽ liên hệ)"}`,
    courseAria: "Khóa học đã hoàn thành, in lên thẻ cắm",
    coursePlaceholder: "Khóa học đã hoàn thành (bắt buộc, VD: 고위정책과정)",
  },

  message: {
    typeAria: "Hình thức lời nhắn",
    types: {
      none: "Không có",
      memo: "Thẻ lời nhắn in sẵn",
      ribbon: `Chữ trên ruy băng (hai bên, mỗi bên khoảng ${RIBBON_MAX_LENGTH} ký tự)`,
      blackboard: `Bảng đen nhỏ (tối đa ${BLACKBOARD_MAX_LENGTH} ký tự kể cả khoảng trắng)`,
    },
    memoAria: "Nội dung thẻ lời nhắn",
    memoPlaceholder: "Nội dung in trên thẻ lời nhắn",
    ribbonLeftAria: "Chữ ruy băng một bên",
    ribbonLeftPlaceholder: `Một bên (khoảng ${RIBBON_MAX_LENGTH} ký tự)`,
    ribbonRightAria: "Chữ ruy băng bên còn lại",
    ribbonRightPlaceholder: `Bên còn lại (khoảng ${RIBBON_MAX_LENGTH} ký tự)`,
    presetsAria: "Nội dung bảng đen",
    custom: "Tự viết",
    customAria: "Tự viết nội dung bảng đen",
    customPlaceholder: `Viết nội dung bảng đen (tối đa ${BLACKBOARD_MAX_LENGTH} ký tự kể cả khoảng trắng)`,
    writtenInKorean: "Sẽ viết bằng tiếng Hàn:",
    describeNone: "Không có",
    describeMemo: (text) => `Thẻ lời nhắn · ${text || "(chưa nhập)"}`,
    describeRibbon: (left, right) => `Ruy băng · ${left || "-"} / ${right || "-"}`,
    describeBlackboard: (text) => `Bảng đen · ${text || "(chưa nhập)"}`,
  },

  blackboardPresets: {
    auto: "Để tiệm viết giúp",
    love: "“Cảm ơn bố mẹ đã nuôi dạy chúng con bằng tình yêu thương. Chúng con sẽ xây dựng gia đình hạnh phúc bằng niềm tin và sự quan tâm.”",
    devotion: "“Cảm ơn bố mẹ vì tình yêu và sự hy sinh bấy lâu nay. Chúng con sẽ sống tốt, luôn sẻ chia cho nhau.”",
    happiness: "“Như ý nghĩa của hoa lan hồ điệp, chúng con sẽ xây dựng gia đình luôn tràn đầy yêu thương và hạnh phúc.”",
  },

  payment: {
    legend: "Phương thức thanh toán",
    methods: {
      bank: {
        label: "Chuyển khoản",
        description: "Hoàn tất sau khi nhận tiền",
        complete: "Đơn đặt hoàn tất khi tiệm xác nhận đã nhận tiền.",
      },
      card: {
        label: "Thẻ",
        description: "Thẻ công ty (qua điện thoại) · trả tại cửa hàng",
        complete: "Khi tiệm gọi điện, vui lòng cho biết số thẻ và ngày hết hạn. Đơn đặt hoàn tất sau khi thanh toán.",
      },
      paypal: {
        label: "PayPal",
        description: "Nước ngoài · phí 10%",
        complete: "Tiệm sẽ gửi yêu cầu thanh toán PayPal qua email. Đơn đặt hoàn tất sau khi thanh toán.",
      },
    },
    cardGuide: [
      "Sau khi kiểm tra đơn, tiệm sẽ liên hệ với quý khách.",
      "Cho biết số thẻ và ngày hết hạn qua điện thoại, tiệm sẽ thanh toán giúp.",
      "Vui lòng không ghi số thẻ vào đơn này.",
    ],
    cardPayerTitle: "Liên hệ người thanh toán thẻ",
    cardPayerDescription: "Nếu người thanh toán thẻ có số điện thoại khác người đặt, vui lòng nhập bên dưới.",
    cardPayerOptions: { same: "Giống người đặt", other: "Khác người đặt" },
    cardPayerAria: "Tên và số điện thoại người thanh toán thẻ",
    cardPayerPlaceholder: "Tên và SĐT người thanh toán (VD: Kim 010-1234-5678)",
    cashReceiptTitle: "Hóa đơn tiền mặt / hóa đơn thuế (Hàn Quốc)",
    cashReceiptOptions: { none: "Không cần", income: "Cá nhân", expense: "Doanh nghiệp", taxInvoice: "Hóa đơn thuế" },
    cashReceiptInputs: {
      income: { placeholder: "Số di động 010-0000-0000", title: "Vui lòng kiểm tra số di động. (VD: 010-1234-5678)" },
      expense: { placeholder: "Mã số kinh doanh 000-00-00000", title: "Vui lòng kiểm tra mã số kinh doanh 10 chữ số. (VD: 123-45-67890)" },
      taxInvoice: { placeholder: "Mã số kinh doanh 000-00-00000", title: "Vui lòng kiểm tra mã số kinh doanh (hoặc mã tổ chức) 10 chữ số. (VD: 123-45-67890)" },
    },
    cashReceiptNumberAria: (label) => `Số cho hóa đơn ${label.toLowerCase()}`,
    taxInvoiceCompanyPlaceholder: "Tên công ty / tổ chức",
    taxInvoiceEmailPlaceholder: "Email nhận hóa đơn thuế",
    taxInvoiceNote: "Sau khi xác nhận thanh toán, chúng tôi sẽ gửi hóa đơn thuế đến email này.",
    naverNote: "Nếu thanh toán bằng Naver Pay, vui lòng đặt riêng trên Naver Booking.",
    naverLink: "Đến Naver Booking ›",
    overseasTitle: "Thanh toán từ nước ngoài?",
    overseasBody: "Có thể thanh toán bằng PayPal. Phí 10% được cộng thêm vào tiền sản phẩm và giao hàng.",
    paypalGuide: [
      "Sau khi kiểm tra đơn, tiệm sẽ gửi yêu cầu thanh toán PayPal đến email bên dưới.",
      "Phí PayPal 10% được cộng thêm vào tiền sản phẩm và giao hàng.",
    ],
    paypalProducts: "Tiền sản phẩm",
    paypalFee: (percent) => `Phí ${percent}%`,
    paypalTotal: "Tổng thanh toán PayPal",
    paypalEmail: "Email nhận yêu cầu thanh toán PayPal",
    paypalEmailPlaceholder: "name@example.com",
  },

  bankCard: {
    title: "Tài khoản nhận tiền",
    deadline: (deadline) => `⏰ Vui lòng chuyển khoản trước ${deadline}. Quá hạn, đặt hoa sẽ tự động bị hủy.`,
    bank: "Ngân hàng NongHyup (농협)",
    holderNote: (holder) => `${holder} · Nếu tên người chuyển khác tên người đặt, vui lòng nhất định báo cho chúng tôi`,
    copy: "Sao chép",
    copied: "Đã chép ✓",
  },

  documents: {
    toggle: "Tôi cần báo giá · phiếu giao dịch",
    description: "Đánh dấu nếu công ty hoặc cơ quan cần chứng từ. Sau khi gửi đơn, bạn có thể tải ngay tệp PDF ở màn hình hoàn tất.",
    groupAria: "Chứng từ cần",
    options: { quote: "Báo giá", statement: "Phiếu giao dịch" },
    companyAria: "Tên công ty · cơ quan",
    companyPlaceholder: "Tên công ty · cơ quan (bên nhận)",
    businessNumberAria: "Mã số kinh doanh",
    businessNumberPlaceholder: "Mã số kinh doanh (không bắt buộc) 000-00-00000",
    businessNumberTitle: "Vui lòng kiểm tra mã số kinh doanh 10 chữ số. (VD: 123-45-67890)",
    panelTitle: "Chứng từ đã yêu cầu",
    download: (title) => `⬇ Tải ${title} (PDF)`,
    downloading: "Đang tạo tệp…",
    downloadNote: "Nhấn để lưu ngay tệp PDF. Trên điện thoại, hãy tìm trong thư mục Tải xuống (iPhone: ứng dụng Tệp). Vui lòng lưu trước khi đóng trang này.",
    editNames: "✏️ Sửa tên sản phẩm trên chứng từ",
    editNamesNote: "Bạn có thể đổi tên sản phẩm in trên báo giá và phiếu giao dịch. Để trống sẽ giữ tên gốc. Giá và số lượng không thay đổi.",
    editNamesClose: "Xong",
    editNameAria: (original) => `Tên sản phẩm thay cho ${original}`,
    downloadFailed: `Không tải được tệp. Vui lòng thử lại; nếu bạn đang mở trong ứng dụng như KakaoTalk, hãy thử bằng Safari hoặc Chrome. Nếu vẫn không được, vui lòng liên hệ tiệm (${businessInfo.phone}).`,
    tabsAria: "Loại chứng từ",
    koreanOnly: "Chứng từ được lập bằng tiếng Hàn.",
  },

  complete: {
    title: "Đã gửi đơn thành công! 🎉",
    receiptNumber: (no) => `Mã đơn ${no}`,
    receiptNote: "Cần mã này khi tra cứu hoặc hủy. Hãy lưu lại bằng nút bên dưới.",
    homeButton: "🏠 Về trang chủ",
    detailsTitle: "Chi tiết đặt hàng",
    nextTitle: "Bước tiếp theo",
    orderer: (name, phone) => `Người đặt ${name} · ${phone}`,
    reminder: "Trước giờ hẹn, chúng tôi sẽ gửi tin nhắn nhắc lịch đến số điện thoại của người đặt.",
    paymentMethod: (label) => `Thanh toán · ${label}`,
    cashReceipt: (label, number) => `Hóa đơn tiền mặt · ${label} ${number}`,
    taxInvoice: (company, number, email) => `Hóa đơn thuế · ${company} ${number} · ${email}`,
    cardPayer: (contact) => `Người thanh toán · ${contact}`,
    cardPayerSame: "Giống người đặt",
    paypal: (amount, email) => `Tổng PayPal ${amount} · gửi yêu cầu đến ${email}`,
    orchidDelivery: (text) => `Lan hồ điệp · ${text}`,
    receiveMethod: (label) => `Cách nhận · ${label}`,
    recipient: (text) => `Người nhận · ${text}`,
    address: (text) => `Địa chỉ giao · ${text}`,
    message: (text) => `Lời nhắn · ${text}`,
  },

  share: {
    kakao: "Gửi cho chính mình qua KakaoTalk",
    kakaoHint: "Trong cửa sổ chia sẻ, chọn 'Trò chuyện với chính mình' để lưu vào KakaoTalk của bạn.",
    other: "Sao chép nội dung · gửi bằng ứng dụng khác",
    copied: "Đã sao chép nội dung đặt hàng. Hãy dán vào tin nhắn hoặc ghi chú để lưu lại.",
    failed: "Không gửi được. Vui lòng chụp màn hình trang này.",
    title: (shopName) => `[${shopName}] Đã tiếp nhận đặt hàng`,
    receipt: (no) => `Mã tiếp nhận ${no}`,
    receiptNote: "* Giữ mã này để hủy.",
    items: (first, others) => (others > 0 ? `${first} và ${others} sản phẩm khác` : first),
    total: (price) => `Tổng ${price}`,
    bank: (bank, number, holder) => `Chuyển khoản: ${bank} ${number} (${holder})`,
    payment: (label) => `Thanh toán: ${label}`,
    lookupButton: "Tra cứu · hủy đặt hàng",
    bookButton: "Đặt hoa",
  },

  submitBar: {
    empty: "Vui lòng chọn sản phẩm và ngày giờ",
    submit: "Đặt hoa",
  },

  privacy: {
    consentLabel: "[Bắt buộc] Tôi đồng ý cho thu thập và sử dụng thông tin cá nhân",
    consentHint: "Vui lòng đánh dấu ô này để hoàn tất đặt chỗ",
    consentError: "Bạn chưa đánh dấu. Hãy đánh dấu ô này rồi nhấn lại nút đặt chỗ.",
    showDetails: "Xem nội dung",
    hideDetails: "Thu gọn",
    items: [
      {
        title: "Thông tin thu thập",
        body: "Tên và số điện thoại người đặt (bắt buộc); tên, số điện thoại và địa chỉ giao hàng của người nhận, nội dung lời nhắn, tên hoặc tên nhóm của người tặng và khóa học đã hoàn thành trên thẻ cắm thăng chức · bế giảng, nhà hàng giao lan và tên đặt bàn, số hóa đơn tiền mặt, mã số kinh doanh · tên công ty · email nhận hóa đơn thuế, liên hệ người thanh toán thẻ, email nhận yêu cầu PayPal, tên công ty và mã số kinh doanh, tên ngân hàng, số tài khoản và chủ tài khoản nhận hoàn tiền khi hủy sau khi đã thanh toán (nếu có)",
      },
      {
        title: "Mục đích sử dụng",
        body: "Tiếp nhận và liên hệ xác nhận đơn, làm hoa và giao nhận, xác nhận thanh toán, xuất hóa đơn tiền mặt, báo giá và phiếu giao dịch, hoàn tiền khi hủy đơn",
      },
      {
        title: "Thời gian lưu",
        body: "Lưu 1 năm sau khi giao hoa rồi hủy (thông tin cần lưu theo luật sẽ được lưu trong thời gian quy định)",
      },
    ],
    refusal: "Quý khách có thể từ chối, nhưng khi đó không thể đặt hoa trực tuyến. Vui lòng gọi điện hoặc dùng Naver Booking.",
    policyLink: "Xem toàn bộ chính sách bảo mật (tiếng Hàn) ›",
    marketingLabel: "[Tùy chọn] Nhận tin nhắn về ưu đãi và sự kiện",
    marketingBody:
      "Chúng tôi sẽ gửi tin nhắn về ưu đãi, sự kiện và ngày kỷ niệm của Saesoon đến số điện thoại người đặt. Thông tin sử dụng: tên và số điện thoại người đặt, ngày đặt và sản phẩm. Sử dụng đến khi bạn rút lại đồng ý (xóa sau 2 năm kể từ lần đặt cuối). Không đồng ý vẫn đặt hoa được, và bạn có thể ngừng nhận bất cứ lúc nào bằng cách báo cho cửa hàng.",
  },

  submit: {
    saving: "Đang lưu đơn…",
    unavailable: `Hiện chưa thể nhận đơn trực tuyến. Vui lòng gọi ${businessInfo.phone} hoặc dùng Naver Booking.`,
    failed: `Không lưu được đơn. Vui lòng thử lại sau hoặc gọi ${businessInfo.phone}.`,
  },

  chat: {
    open: "💬 Hỏi đáp",
    title: "Câu hỏi thường gặp Saesoon",
    close: "Đóng",
    intro: "Xin chào! Hãy bấm vào câu hỏi bạn quan tâm.",
    more: "Xem câu hỏi khác?",
    notListed: "Không có câu hỏi bạn cần? Hãy gọi điện hoặc nhắn KakaoTalk cho chúng tôi.",
    call: "📞 Gọi điện",
    kakao: "💛 Tư vấn KakaoTalk",
    reset: "Bắt đầu lại",
    topics: {
      deliveryFee: "Phí giao hàng bao nhiêu?",
      pickup: "Nhận hoa tại cửa hàng thế nào?",
      payment: "Thanh toán thế nào?",
      location: "Cửa hàng ở đâu, mở cửa lúc nào?",
      deadline: "Phải chuyển tiền trước khi nào?",
    },
    pickupAnswer: "Trước giờ hẹn, chúng tôi sẽ nhắn tin gửi ảnh hoa đã hoàn thành. Sau khi nhận ảnh, bạn có thể đến lấy bất cứ lúc nào trong 24 giờ tại chỗ nhận hoa tự phục vụ cạnh cửa kính (gần quầy) trong cửa hàng. Sớm hoặc muộn hơn giờ hẹn một chút cũng không sao.",
    paymentAnswer: "Trong đơn, bạn có thể chọn chuyển khoản, thẻ hoặc PayPal (từ nước ngoài). Sau khi đặt, tài khoản nhận tiền riêng hoặc cửa sổ thanh toán thẻ sẽ mở ra, và đơn được xác nhận tự động khi đã nhận tiền. Thẻ doanh nghiệp: cửa hàng sẽ liên hệ và thanh toán qua điện thoại. Đừng ghi số thẻ vào đơn.",
    deadlineAnswer: "Thông thường vui lòng chuyển tiền trong vòng 24 giờ sau khi đặt (ngắn hơn nếu giờ nhận hoa gần). Hạn chính xác hiện bằng chữ đỏ ở màn hình hoàn tất và trong [Tra cứu đặt hàng]; quá hạn chưa thanh toán thì đơn tự động bị hủy.",
    coverLine: (min: string, max: string) => `Nếu hoa gửi tới một địa chỉ từ ${min} trở lên, Saesoon trả tối đa ${max} phí giao hàng.`,
    addressLine: (address: string, landmark: string) => `Địa chỉ: ${address} (${landmark})`,
  },

  footer: {
    business: { tradeName: "Tên cửa hàng", representative: "Đại diện", businessNumber: "Mã số đăng ký kinh doanh", phone: "Điện thoại" },
    /** 배달 지역 한 줄 (구글 검색에도 쓰임) */
    area: "Giao hoa tại Jeonju, Wanju · Giao hoa đến Viện Phát triển Nhân lực Chính quyền Địa phương (lễ thăng chức, lễ tốt nghiệp) · Tiệm hoa tự phục vụ 24 giờ tại Thành phố Đổi mới Jeonju",
    /** 상황별 꽃 한 줄 (구글 검색에도 쓰임) */
    occasions: "Bó hoa, giỏ hoa tại Jeonju · Hoa sinh nhật, kỷ niệm, cầu hôn · Hoa Ngày Cha Mẹ, Ngày Nhà giáo, lễ tốt nghiệp, lễ nhập học · Giỏ hoa mừng thọ 60, 70, 80 tuổi · Lan hồ điệp làm quà ra mắt hai bên gia đình · Hoa chúc mừng thăng chức, nghỉ hưu · Tiệm hoa chuyên cho doanh nghiệp · Trang trí hoa và giao hoa cho sự kiện doanh nghiệp, cơ quan công",
    /** 기념일 꽃 한 줄 (구글 검색에도 쓰임) */
    seasons: "Bó hoa và giao hoa dịp Valentine, White Day, Rose Day, Pepero Day, Giáng sinh",
    /** 주제별 소개 페이지 링크 (페이지 내용은 한국어 — data/guidePages) */
    guidesTitle: "Hướng dẫn hoa (tiếng Hàn)",
    guides: {
      occasions: "Hoa sinh nhật, Ngày Cha Mẹ, tốt nghiệp, mừng thọ 70",
      orchid: "Lan hồ điệp làm quà ra mắt gia đình",
      institute: "Hoa lễ thăng chức, tốt nghiệp tại Viện Phát triển Nhân lực",
      business: "Hoa cho sự kiện doanh nghiệp, cơ quan công",
    },
    privacy: "Chính sách bảo mật",
    refund: "Chính sách hủy & hoàn tiền",
  },

  validation: {
    unreadable: "Không đọc được thông tin đặt hoa.",
    privacy: "Vui lòng đồng ý thu thập và sử dụng thông tin cá nhân.",
    ordererName: "Vui lòng nhập tên người đặt.",
    ordererPhone: "Vui lòng kiểm tra số điện thoại người đặt.",
    unknownProduct: "Có sản phẩm không còn tồn tại. Vui lòng tải lại trang.",
    quantity: "Vui lòng kiểm tra số lượng sản phẩm.",
    duplicateProduct: "Thông tin sản phẩm bị trùng.",
    noItems: "Vui lòng chọn ít nhất 1 sản phẩm.",
    schedule: "Vui lòng chọn ngày và giờ.",
    scheduleClosed: "Không thể đặt giờ đã chọn nữa. Vui lòng chọn lại ngày giờ.",
    deliveries: "Vui lòng kiểm tra thông tin người nhận · lời nhắn.",
    recipientName: "Vui lòng nhập tên người nhận hàng.",
    recipientPhone: "Vui lòng kiểm tra số điện thoại người nhận.",
    recipientAddress: "Vui lòng nhập địa chỉ giao hàng.",
    topperCourse: "Vui lòng nhập khóa học đã hoàn thành để in lên thẻ cắm bế giảng.",
    orchidRestaurant: "Vui lòng nhập tên nhà hàng (hoặc địa chỉ) để giao lan.",
    orchidReservationName: "Vui lòng nhập tên đặt bàn tại nhà hàng.",
    cashReceiptPhone: "Vui lòng kiểm tra số di động cho hóa đơn tiền mặt.",
    cashReceiptBusiness: "Vui lòng kiểm tra mã số kinh doanh cho hóa đơn tiền mặt.",
    taxInvoiceBusiness: "Vui lòng kiểm tra mã số kinh doanh cho hóa đơn thuế.",
    taxInvoiceCompany: "Vui lòng nhập tên công ty cho hóa đơn thuế.",
    taxInvoiceEmail: "Vui lòng kiểm tra email nhận hóa đơn thuế.",
    cardPayer: "Vui lòng nhập liên hệ người thanh toán thẻ.",
    paypalEmail: "Vui lòng kiểm tra email nhận yêu cầu thanh toán PayPal.",
    documentCompany: "Vui lòng nhập tên công ty · cơ quan cho chứng từ.",
    documentBusinessNumber: "Vui lòng kiểm tra mã số kinh doanh cho chứng từ.",
  },

  toss: {
    testNotice: "🧪 Đây là trang thanh toán thử để Toss Payments xét duyệt. Không trừ tiền thật và cửa hàng sẽ không xử lý đặt hoa này.",
    bankDescription: "Tài khoản riêng · tự xác nhận",
    cardDescription: "Thẻ cá nhân trả ngay · thẻ công ty · trả tại cửa hàng",
    bankGuide: [
      "Khi bấm [Đặt], một tài khoản nhận tiền dành riêng cho lượt đặt này sẽ được tạo.",
      "Chuyển khoản vào tài khoản đó sẽ được xác nhận tự động. Tên người chuyển khác cũng không sao.",
      "Bạn có thể yêu cầu hóa đơn tiền mặt ở màn hình nhận tài khoản.",
    ],
    cardKindTitle: "Bạn thanh toán bằng thẻ nào?",
    cardKinds: {
      online: { label: "Thẻ cá nhân", description: "Cửa sổ thanh toán thẻ mở ngay khi bấm [Đặt]" },
      keyin: { label: "Thẻ công ty (nhập tay)", description: "Cửa hàng sẽ liên hệ — vui lòng cho biết số thẻ và ngày hết hạn" },
      store: { label: "Thanh toán tại cửa hàng", description: "Sau khi đặt, vui lòng đến cửa hàng thanh toán bằng máy quẹt thẻ" },
    },
    storePay: {
      title: "Vui lòng thanh toán tại cửa hàng",
      rule: "Vui lòng thanh toán trong 24 giờ sau khi đặt (nếu gần giờ nhận thì trước giờ nhận 3 tiếng). Quá hạn, đặt hoa sẽ tự động bị hủy.",
      where: (address) => `Cửa hàng Saesoon: ${address} (mở 24h không người; nhân viên T2–T6 9–17h)`,
      deadline: (deadline) => `⏰ Vui lòng thanh toán tại cửa hàng trước ${deadline}. Quá hạn, đặt hoa sẽ tự động bị hủy.`,
    },
    payNow: "Thanh toán bằng thẻ",
    payNowBank: "Nhận tài khoản chuyển khoản",
    opening: "Đang mở cửa sổ thanh toán…",
    pending: "Thanh toán chưa hoàn tất. Vui lòng bấm nút bên dưới để hoàn tất.",
    pendingBank: "Bạn chưa nhận tài khoản chuyển khoản. Vui lòng bấm nút bên dưới để nhận tài khoản riêng cho lượt đặt này.",
    cardDone: "✅ Đã thanh toán thẻ xong.",
    bankWaiting: "Vui lòng chuyển khoản vào tài khoản bên dưới. Khoản tiền sẽ được xác nhận tự động.",
    bankDone: "✅ Đã xác nhận chuyển khoản.",
    accountLabel: "Tài khoản riêng cho lượt đặt này",
    amount: (price: string) => `Số tiền cần chuyển ${price}`,
    dueDate: (text: string) => `Vui lòng chuyển trước ${text} (giờ Hàn Quốc)`,
    expired: `Đã quá hạn chuyển khoản. Vui lòng liên hệ cửa hàng (${businessInfo.phone}).`,
    canceled: "Thanh toán đã bị hủy.",
    receipt: "Xem biên lai ›",
    successTitle: "Đặt hoa và thanh toán đã hoàn tất! 🎉",
    successTitleBank: "Đã nhận đặt hoa! Chỉ còn chuyển khoản",
    checking: "Đang kiểm tra thanh toán…",
    failTitle: "Thanh toán chưa hoàn tất",
    failBody: "Yêu cầu đặt hoa đã được lưu. Bạn có thể thanh toán lại bằng nút bên dưới, hoặc sau đó trong [Tra cứu đặt hoa].",
    failReason: (message: string) => `Lý do: ${message}`,
    goLookup: "Đến Tra cứu đặt hoa ›",
    goHome: "Quay lại trang đặt hoa",
    errors: {
      unavailable: `Hiện không thể thanh toán trực tuyến. Vui lòng liên hệ cửa hàng (${businessInfo.phone}).`,
      notFound: "Không tìm thấy lượt đặt. Vui lòng kiểm tra trong [Tra cứu đặt hoa].",
      notPayable: "Lượt đặt này đã thanh toán hoặc hiện không thể thanh toán. Vui lòng kiểm tra trong [Tra cứu đặt hoa].",
      amountMismatch: `Số tiền thanh toán khác với số tiền đặt. Vui lòng liên hệ cửa hàng (${businessInfo.phone}).`,
      failed: `Không thể xử lý thanh toán. Vui lòng thử lại hoặc liên hệ cửa hàng (${businessInfo.phone}).`,
    },
  },
  graduationTopper: {
    title: "Nhận que cắm tốt nghiệp (miễn phí)",
    badge: "Miễn phí",
    desc: (period: string) => `Đơn nhận hoa trong ${period} được tặng miễn phí một que cắm tốt nghiệp cho mỗi bó hoa.`,
    dateHint: (period: string) => `Chọn ngày trong ${period} để nhận.`,
    unavailable: (period: string) => `Ngày bạn chọn không nhận được que cắm tốt nghiệp. (chỉ ${period})`,
    photoAlt: "Ảnh que cắm tốt nghiệp",
    schoolTitle: "Bạn sẽ nhận que cắm tốt nghiệp 🎓",
    schoolLabel: "Bạn có thể cho biết tốt nghiệp trường nào không? (không bắt buộc)",
    schoolPlaceholder: "Ví dụ: Đại học Quốc gia Jeonbuk",
    count: (count: number) => `Mỗi bó một que — tổng cộng ${count} que.`,
  },
  minPrice: {
    names: { graduation: "Mùa tốt nghiệp" },
    period: (name: string, sm: number, sd: number, em: number, ed: number) => `${name} (${sd}/${sm}–${ed}/${em})`,
    upcoming: (period: string, price: string, count: number) =>
      `Nếu nhận hoa trong ${period}, bạn có thể đặt khi tổng tiền gồm sản phẩm mua thêm đạt ${price} trở lên, hoặc khi đặt ít nhất ${count} sản phẩm hoa.`,
    blocked: (period: string, price: string, count: number) =>
      `Ngày đã chọn nằm trong ${period}. Bạn có thể đặt khi tổng tiền gồm sản phẩm mua thêm đạt ${price} trở lên, hoặc khi đặt ít nhất ${count} sản phẩm hoa.`,
    conflict: (period: string, price: string, items: string, count: number) =>
      `Để đặt ${items} trong ${period}, hãy mua thêm sản phẩm để tổng tiền đạt ít nhất ${price}, hoặc đặt ít nhất ${count} sản phẩm hoa.`,
    server: (period: string, price: string, count: number) =>
      `Trong ${period}, tổng tiền gồm sản phẩm mua thêm phải đạt ít nhất ${price}, hoặc đơn phải có ít nhất ${count} sản phẩm hoa.`,
  },
  salePeriod: {
    receiptResumes: (name: string, month: number, day: number) => `Có thể nhận ${name} từ ngày ${day}/${month}. Vui lòng chọn ngày khác hoặc bỏ sản phẩm này.`,
    ended: (month: number, day: number) => `Đã ngừng bán. (Chỉ nhận đơn đến ngày ${day}/${month})`,
    endedBadge: "Ngừng bán",
    soldOutBadge: "Hết hàng",
    soldOut: "Sản phẩm này đã hết hàng.",
    soldOutServer: (item) => `${item} đã hết hàng. Vui lòng bỏ ra và đặt lại.`,
    blocked: (month: number, day: number) => `Chỉ nhận đơn có ngày nhận đến ${day}/${month}.`,
    conflict: (items: string, month: number, day: number) =>
      `${items} chỉ nhận đến ngày ${day}/${month}. Vui lòng bỏ ra hoặc chọn ngày sớm hơn.`,
    server: (name: string, month: number, day: number) =>
      `${name} chỉ nhận đến ngày ${day}/${month}. Vui lòng chọn lại ngày hoặc sản phẩm.`,
  },
};
