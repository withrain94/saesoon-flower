import {
  BLACKBOARD_MAX_LENGTH,
  ORDER_CLOSE_HOUR,
  ORDER_OPEN_HOUR,
  RIBBON_MAX_LENGTH,
  SAME_DAY_LEAD_HOURS,
} from "@/data/reservationOptions";
import { businessInfo } from "@/data/shop";
import type { Messages } from "./ko";

/** English — 모양은 ko.ts와 같아야 한다 */

const hour12 = (hour: number) => (hour % 12 === 0 ? 12 : hour % 12);
const ampm = (hour: number) => (hour < 12 ? "AM" : "PM");
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekdaysLong = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthsLong = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const en: Messages = {
  htmlLang: "en",

  format: {
    price: (price) => `₩${price.toLocaleString("en-US")}`,
    priceShort: (price) => `₩${price.toLocaleString("en-US")}`,
    weekdays,
    dateShort: (month, day, weekday) => `${weekdays[weekday]}, ${months[month - 1]} ${day}`,
    dateLong: (month, day, weekday) => `${weekdaysLong[weekday]}, ${monthsLong[month - 1]} ${day}`,
    time: (hour) => `${hour > 12 ? hour - 12 : hour}:00 ${ampm(hour)}`,
    slotShort: (hour) => `${hour > 12 ? hour - 12 : hour}:00`,
    morning: "Morning",
    afternoon: "Afternoon & evening",
    deadline: (dateLong, hour, minute) =>
      `${hour12(hour)}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${ampm(hour)} on ${dateLong}`,
    itemName: (categoryName, priceLabel) => `${categoryName} ${priceLabel}`,
    unitName: (itemName, unitNo, quantity) => `${itemName} (${unitNo}/${quantity})`,
    listSeparator: " · ",
  },

  common: {
    optional: "Optional",
    close: "Close",
  },

  shop: {
    name: "Saesoon Jeonju Innovation City",
    tagline: "A 24-hour self-service flower shop — reservations, custom orders and unattended pickup.",
  },

  header: {
    siteLink: "About ›",
    lookupLink: "My booking",
    /** 손님 화면 "맨 위로" 버튼 (2027-01-03 사용자 요청) */
    scrollTop: "Top",
    language: "Language",
  },

  hero: {
    title: (categoryNames) => `Reserve ${categoryNames}`,
    imageAlt: "Saesoon flower bouquet",
  },

  categories: {
    bouquet: { name: "Bouquet", tagline: "A gift to hand over in person" },
    basket: { name: "Flower basket", tagline: "A gift to display and enjoy longer" },
    orchid: {
      name: "Orchid",
      tagline: "Bojagi-wrapped gift for meeting the families",
      popularNote: "Set of 2 · one for each family",
      notice: {
        summary: [
          "The orchid variety can't be chosen — it changes every season.",
          "We prepare them in white.",
          "A certified bojagi (Korean wrapping cloth) artist picks the wrapping color to suit the orchids and wraps them by hand.",
        ],
        full: [
          "!We kindly ask for your understanding that the variety cannot be specified!",
          "Phalaenopsis orchids\narrive in different varieties every season,",
          "and even in the same color,\nthe leaves, the number of buds and the tone differ slightly.",
          "That's why we aim to send\nnot identical, factory-made flowers,\nbut orchids that are unique\nto you as a couple.",
          "However! The color can be fixed to white.",
          "If you request white orchids,\nwhich give a clear and graceful impression like a bride,\nwe will carefully prepare\nthe finest-quality orchids to match.",
          "At Saesoon,\na florist who is also\na certified 1st-grade bojagi art expert\nwraps the flowers by hand.",
          "The bojagi color is chosen\nconsidering\n- the tone of the white orchids\n- the length of the flower stalks\n- the spread of the leaves,\nso each time we prepare\nthe wrapping cloth color that suits them best.",
        ],
      },
    },
    doll: {
      name: "Chocolate & plush bouquets",
      tagline: "Chiikawa plush bouquets and chocolate-filled bouquet packages",
      popularNote: "Chiikawa plush bouquets · Happy Hippo & Ferrero Rocher chocolate bouquets · plushies can also be added on their own",
      notice: {
        summary: [
          "Leave the color on “Up to the florist” and we'll wrap it in the character's or photo's color.",
          "Flowers may differ slightly from the photo depending on the season and stock.",
          "Want an extra plush or chocolate? Add it under “Add chocolates & plushies” below.",
        ],
        full: [
          "Chiikawa bouquets — recommended colors by character",
          "Chiikawa — pink",
          "Hachiware — light pink flowers + blue wrapping",
          "Usagi — yellow",
          "Chocolate bouquets — an ₩80,000 bouquet with as many chocolates as the product name says. (Silva Pink: 50 Silva Pink roses + 10 Ferrero Rocher)",
          "For another color, choose it under “Preferred colors” in the form or write it in “Other”.",
        ],
      },
    },
    pot: {
      name: "Potted plants",
      tagline: "A green gift that stays for a long time",
      popularNote: "Phalaenopsis orchid pots · Color schefflera · Orchid baskets",
      notice: {
        summary: [
          "These are living plants, so leaf shape, number of flowers and size may differ slightly from the photos.",
          "Orchid baskets use whichever basket we have, so the design may differ from the photo.",
          "You can add a ribbon or a memo card.",
        ],
        full: [
          "Plant care",
          "Color schefflera — keep it in a bright spot away from strong direct sun. Water thoroughly when the topsoil is dry.",
          "Orchid — water once a week. While wrapped, gently pull the wrapping open and pour a little water; once unwrapped, soak the moss well.",
          "Keep orchids in partial shade, away from strong sun and air-conditioner drafts. Flowers last over a month and bloom again after they fall.",
          "Orchid baskets are wrapped with the basket and paper we have that day, so shape and color may differ from the photo.",
        ],
      },
    },
    xmastree: {
      name: "Christmas plants",
      tagline: "Until Dec 28 · festive plant gifts",
      popularNote: "Araucaria mini tree · Gold cypress pouch · Poinsettia",
      notice: {
        summary: [
          "Only for pickup/delivery dates up to Dec 28. (This menu disappears from Dec 29.)",
          "These are living plants, so shape, size and leaf color may differ slightly from the photos.",
        ],
        full: [
          "Start Christmas with one little tree!",
          "This winter, Saesoon has prepared special Christmas plant gifts.",
          "Bright red Christmas decorations, a lovely mini tree, and a plant pouch wrapped in a Santa-belt ribbon!",
          "We carefully chose every plant, pot and decoration so even a small space can feel full of Christmas.",
        ],
      },
    },
  },

  products: {
    "bouquet-50000": {
      title: "[Easy gift] Small but pretty",
      points: [
        "Small is fine, as long as it's mostly pretty main flowers.",
        "I want to give a gift in a size that isn't overwhelming.",
        "I want something easy to carry.",
      ],
    },
    "bouquet-60000": {
      title: "TOP 2) A proper bouquet",
      points: [
        "It doesn't need to be huge, but I want a bouquet that makes them happy.",
        "I want to remember our anniversary beautifully.",
        "Please make it in the most standard size.",
      ],
    },
    "bouquet-70000": {
      title: "TOP 5) Quality over size",
      points: [
        "The standard size with extra pretty flowers, please.",
        "Quality matters more than size.",
        "I'd rather it not be too small.",
      ],
    },
    "bouquet-80000": {
      title: "BEST) A little fuller",
      points: [
        "I'd like it to look full and lush.",
        "I want them to feel good when they receive it.",
        "I want to put in more thought than usual.",
      ],
    },
    "bouquet-90000": {
      title: "[Anniversary] Pretty and full",
      points: [
        "I want it full of pretty flowers.",
        "I'd like to add more main flowers.",
        "I want to give them an armful of flowers.",
      ],
    },
    "bouquet-100000": {
      title: "TOP 3) It's an important day",
      points: [
        "I want to truly move them on our anniversary.",
        "It's for a proposal.",
        "Please focus on quality rather than size.",
      ],
    },
    "bouquet-150000": {
      title: "TOP 4) Large bouquet",
      points: [
        "I want a size that makes people say “wow”.",
        "Pretty flowers, but with an even fuller feel.",
        "It's something I want to try at least once.",
      ],
    },
    "bouquet-200000": {
      title: "[For events] Extra-large bouquet",
      points: ["Make it as big as possible.", "I want an extra-large bouquet."],
    },
    "bouquet-300000": {
      title: "[Premium] Special armful bouquet",
      points: [
        "A special bouquet made with wedding flowers, the finest of all! (Seasonal flowers are used)",
        "It may be hard to make on short notice, so we recommend booking in advance.",
        "I want a big, special bouquet no matter what.",
        "I'm planning to propose.",
      ],
    },
    "basket-70000": {
      title: "[Everyday gift] Basic flower basket",
      points: ["A nice size for a pretty, casual gift", "Great for housewarmings, small gifts and congratulations"],
    },
    "basket-80000": {
      title: "TOP 3) Fuller basic basket",
      points: ["A basic basket made fuller, or in a special color palette"],
    },
    "basket-100000": {
      title: "BEST) Event flower basket",
      points: [
        "A popular size for anniversary gifts and events",
        "The most popular size for birthdays, partners and parents",
        "Proportions that look great in photos",
      ],
    },
    "basket-150000": {
      title: "TOP 2) Fuller event basket",
      points: [
        "An event basket made fuller, or in a special color palette",
        "The ideal fullness for events, exhibitions and celebrations",
      ],
    },
    "basket-200000": {
      title: "[For events] Large flower basket",
      points: ["A size that stands out at venues, exhibitions and openings", "A style that catches the eye from afar"],
    },
    "basket-300000": {
      title: "[Premium] Fuller large flower basket",
      points: [
        "A large basket, generously filled",
        "Noticeably more flowers than the large basket",
        "An impressive size for photos and events",
      ],
    },
    "orchid-120000": {
      title: "Bojagi-wrapped orchids for meeting the families (set of 2)",
      points: [
        "Graceful white phalaenopsis + bojagi colors (such as pink and blue for the bride and groom) chosen by our designer",
        "A set of 2, so each family receives one",
        "Free delivery to Jeonju family-meeting restaurants such as Honamgak, Gung and Gogungdam",
        "Double wrapping, so it can be kept wrapped and cared for after gifting",
      ],
    },
    "doll-chiikawa": {
      title: "[Pink] Chiikawa's Rosy Confession",
      name: "Chiikawa bouquet",
      points: [
        "A Chiikawa plush tucked in among the flowers — instantly heart-melting.",
        "Recommended wrapping: pink, the perfect match for shy Chiikawa.",
        "The flowers fade, but the plush stays — a gift remembered for a long time.",
      ],
    },
    "doll-hachiware": {
      title: "[Light pink · Blue] Hachiware's Sky-Blue Cheer",
      name: "Hachiware bouquet",
      points: [
        "Cheerful, kind-hearted Hachiware delivers your encouragement.",
        "Recommended: light pink flowers with blue wrapping — just like Hachiware's ears.",
        "Great for birthdays, passing an exam or a little cheering up.",
      ],
    },
    "doll-usagi": {
      title: "[Yellow] Usagi's Yellow “Ura!”",
      name: "Usagi bouquet",
      points: [
        "Wild and wacky Usagi makes them burst out laughing the moment they see it.",
        "Recommended wrapping: yellow, bright and lively.",
        "Great for graduations, congratulations or a mood boost.",
      ],
    },
    "doll-trio": {
      title: "[Trio] All Three Chiikawa Friends",
      name: "Chiikawa trio bouquet",
      points: [
        "Chiikawa, Hachiware and Usagi, all together in one bouquet.",
        "A fan's dream — a bouquet made for photos.",
        "Give all their favorite friends at once for a birthday or anniversary.",
      ],
    },
    "doll-hachiware-snack": {
      title: "[Blue] Hachiware: Got Your Snacks?",
      name: "Hachiware snack bouquet",
      points: [
        "Hachiware plus Happy Hippo and Ferrero Rocher chocolates, tucked in among the flowers.",
        "Recommended: blue wrapping with light pink and sky-blue flowers — Hachiware's colors.",
        "Flowers and treats in one — great for birthdays, cheering up or saying thanks.",
      ],
    },
    "doll-trio-celebrate": {
      title: "[Fuller, Cream · Yellow] All Three Came to Celebrate",
      name: "Chiikawa trio celebration bouquet",
      points: [
        "Made fuller, with more flowers than the 90,000 won trio bouquet.",
        "Chiikawa, Hachiware and Usagi celebrate together among yellow and cream flowers.",
        "Recommended: cream wrapping with yellow and white flowers — bright and warm.",
        "Perfect for big celebrations like graduations, birthdays or passing an exam.",
      ],
    },
    "doll-trio-graduation": {
      title: "[Cream · Yellow] All Three Came for Your Graduation!",
      name: "Chiikawa trio graduation bouquet",
      points: [
        "Chiikawa, Hachiware and Usagi came together to celebrate the graduation.",
        "Cream wrapping with yellow roses, gerberas, daisies and carnations, finished with a yellow ribbon.",
        "The signature bouquet from Saesoon's graduation poster.",
      ],
    },
    "doll-choco-hippo15": {
      title: "[Pink] Sweet Pink Bouquet with 15 Happy Hippos",
      name: "Chocolate bouquet with 15 Happy Hippos",
      points: [
        "An ₩80,000 bouquet with 15 Kinder Happy Hippos tucked in.",
        "Pink wrapping for a lovely, sweet mood.",
        "Great for birthdays, anniversaries or a confession.",
      ],
    },
    "doll-choco-hippo20": {
      title: "[Yellow] Sunshine Bouquet with 20 Happy Hippos",
      name: "Chocolate bouquet with 20 Happy Hippos",
      points: [
        "An ₩80,000 bouquet generously filled with 20 Kinder Happy Hippos.",
        "Yellow and peach tones for a bright, warm mood.",
        "Great for graduations, passing exams or cheering someone on.",
      ],
    },
    "doll-choco-ferrero10": {
      title: "[Cream] Soft Gold Bouquet with 10 Ferrero Rocher",
      name: "Chocolate bouquet with 10 Ferrero Rocher",
      points: [
        "An ₩80,000 bouquet with 10 Ferrero Rocher tucked in.",
        "Cream wrapping with yellow and white flowers — subtle and elegant.",
        "A good first chocolate bouquet to give.",
      ],
    },
    "doll-choco-ferrero15": {
      title: "[Yellow] Sparkling Gold Bouquet with 15 Ferrero Rocher",
      name: "Chocolate bouquet with 15 Ferrero Rocher",
      points: [
        "An ₩80,000 bouquet with 15 Ferrero Rocher that sparkle in gold.",
        "Bright and full alongside yellow flowers.",
        "Great for graduations, promotions and celebrations.",
      ],
    },
    "doll-choco-ferrero20": {
      title: "[Full] Golden Bouquet with 20 Ferrero Rocher",
      name: "Chocolate bouquet with 20 Ferrero Rocher",
      points: [
        "An ₩80,000 bouquet packed with 20 Ferrero Rocher.",
        "Big, eye-catching volume the moment it's received.",
        "Great for special celebrations and events.",
      ],
    },
    "doll-choco-silvapink": {
      title: "[Premium] 50 Silva Pink Roses + 10 Ferrero Rocher",
      name: "50 Silva Pink roses & Ferrero Rocher bouquet",
      points: [
        "50 fluffy Silva Pink roses with 10 Ferrero Rocher added.",
        "An armful of pink that will be remembered for a long time.",
        "Perfect for proposals, anniversaries and other special days.",
      ],
    },
    "pot-schefflera": {
      title: "[Bright leaves] Color schefflera",
      name: "Color schefflera pot",
      points: [
        "Flower meaning: good luck, truth",
        "Yellow-green variegated leaves spread out and brighten any space. Easy to care for, even for beginners.",
        "Great for: openings, moving, promotions, housewarmings, office desks",
      ],
    },
    "pot-orchid-pot-pink": {
      title: "[Full of happiness] Phalaenopsis orchid pot",
      name: "'Full of happiness' orchid pot",
      points: [
        "Flower meaning: happiness flies in like a butterfly",
        "A pink orchid full of buds and blooms.",
        "Size: about 30cm wide × 65cm tall",
        "Great for: promotions, inaugurations, openings, a long-lasting gift for an office or shop",
        "Flower color, number of blooms and pot shape depend on the orchids we have at the time. If you want a specific color, please ask us first.",
      ],
    },
    "pot-orchid-pot-white": {
      title: "[With gratitude] Phalaenopsis orchid pot",
      name: "'With gratitude' orchid pot",
      points: [
        "Flower meaning: happiness flies in like a butterfly",
        "White petals with a purple accent.",
        "Size: about 20cm wide × 60cm tall",
        "Great for: promotions, inaugurations, openings, a gift for someone you're grateful to",
        "Flower color, number of blooms and pot shape depend on the orchids we have at the time. If you want a specific color, please ask us first.",
      ],
    },
    "pot-orchid-pot-classic": {
      title: "[With appreciation] Phalaenopsis orchid pot",
      name: "'With appreciation' orchid pot",
      points: [
        "Flower meaning: happiness flies in like a butterfly",
        "Deep pink flowers with fresh green leaves.",
        "Size: about 20cm wide × 55cm tall",
        "Great for: promotions, new posts, openings — thanking someone for their hard work",
        "Flower color, number of blooms and pot shape depend on the orchids we have at the time. If you want a specific color, please ask us first.",
      ],
    },
    "pot-orchid-pink": {
      title: "[Pink] Orchid basket",
      name: "Pink orchid basket",
      points: [
        "Flower meaning: happiness flies to you",
        "A bright pink phalaenopsis wrapped in a rattan basket.",
        "Great for: birthdays, promotions, openings, thank-you gifts for parents or teachers",
        "The basket is random, so the design may differ from the photo.",
      ],
    },
    "pot-orchid-white": {
      title: "[White] Swan orchid basket",
      name: "White swan orchid basket",
      points: [
        "Flower meaning: happiness flies to you — white orchids also mean purity and respect.",
        "An elegant white phalaenopsis, like a swan, in a rattan basket with a clear handled bag.",
        "Great for: promotions, inaugurations, openings, thank-you gifts, housewarmings",
        "The basket is random, so the design may differ from the photo.",
      ],
    },
    "xmastree-araucaria": {
      title: "Araucaria mini tree",
      name: "Araucaria mini tree",
      points: [
        "Pretty tiered green branches with Christmas decorations.",
        "A white pot with red stripes for a classic Christmas look.",
      ],
    },
    "xmastree-cypress": {
      title: "Gold cypress pouch",
      name: "Gold cypress pouch",
      points: [
        "Fresh lime-green leaves with a gentle lemon scent!",
        "A Christmas plant gift cutely wrapped with a Santa-belt ribbon.",
      ],
    },
    "xmastree-poinsettia-mini": {
      title: "Poinsettia mini (10–15cm)",
      name: "Poinsettia mini",
      points: [
        "The classic red Christmas poinsettia in a mini size that fits in your hand.",
        "Green wrapping and a Merry Christmas pick — an easy little gift.",
      ],
    },
    "xmastree-poinsettia-gift": {
      title: "Poinsettia gift size (15–20cm)",
      name: "Poinsettia gift size",
      points: [
        "Full red leaves that fill the room with holiday mood.",
        "Gift size with green wrapping, a red ribbon and a Christmas pick.",
      ],
    },
  },

  events: {
    institutePromotion: {
      calendarLabel: "Promo",
      shortTitle: (term) => `Class ${term} promotion ceremony`,
      title: (term) => `Local Government Officials Development Institute — Class ${term} Promotion Ceremony`,
      highlights: [
        "Officials gather in Wanju from all over the country and many travel far, so flower baskets are especially popular.",
        "A free promotion topper is included.",
        "The pickup time is 8 AM.",
      ],
      forEventYes: "Yes, for the ceremony",
      forEventHint: "For the ceremony, we add a free promotion topper.",
      topperTitle: "🎓 Promotion topper (free)",
      topperDescription:
        "Enter the name or team name of the sender (the person giving the flowers) for the topper. If left blank, the shop will contact you.",
    },
    instituteLongCourse: {
      calendarLabel: "Grad.",
      shortTitle: () => "Long-term course graduation",
      title: () => "Local Government Officials Development Institute — Long-term Course Graduation Ceremony",
      highlights: [
        "A free graduation topper is included.",
        "Toppers differ by course, so please enter the course completed in the form.",
        "The pickup time is 8 AM.",
      ],
      forEventYes: "Yes, for the graduation",
      forEventHint: "For the graduation, we add a free graduation topper.",
      topperTitle: "🎓 Graduation topper (free)",
      topperDescription:
        "Toppers differ by course, so please enter the course completed, plus the name or team name of the sender (the person giving the flowers) for the topper.",
    },
    pepero: {
      calendarLabel: "Pepero Day",
      shortTitle: () => "Pepero Day",
      title: () => "Pepero Day, November 11",
      highlights: [
        "You can add chocolates in the reservation form.",
        "We wrap the flowers and chocolates together.",
        "Popular time slots fill up early, so please book soon.",
      ],
    },
    christmasEve: {
      calendarLabel: "Xmas Eve",
      shortTitle: () => "Christmas Eve",
      title: () => "Christmas Eve, December 24",
      highlights: [
        "Bouquets and baskets with a festive year-end feel.",
        "You can add chocolates in the reservation form.",
        "Popular time slots fill up early, so please book soon.",
      ],
    },
    christmas: {
      calendarLabel: "Xmas",
      shortTitle: () => "Christmas",
      title: () => "Christmas Day, December 25",
      highlights: [
        "Bouquets and baskets with a festive year-end feel.",
        "You can add chocolates in the reservation form.",
        "Popular time slots fill up early, so please book soon.",
      ],
    },
  },

  eventBanner: {
    ariaLabel: "Special day reservations",
    book: (categoryName) => `Reserve ${categoryName.toLowerCase()}`,
    later: "Upcoming",
    bookShort: "Reserve",
    dateNote: (date) => `Tapping a button below sets the delivery date to ${date}.`,
    notForEvent: "Not ordering for the Institute ceremony?",
    otherDate: "Book for another date",
    deadline: (deadline) => `Please reserve by ${deadline}.`,
  },

  categoryEntry: {
    ariaLabel: "Product types",
    title: "What would you like to reserve?",
    subtitle: "You can add several items and reserve them all at once.",
    photoAlt: (name) => `${name} example photo`,
    count: (count) => `${count} added`,
    startingFrom: (price) => `From ${price}`,
  },

  naverBanner: {
    ariaLabel: "Naver Booking",
    title: "Paying with Naver Pay?",
    description: "Book directly on Naver Booking — no form needed.",
    linkAria: (name) => `${name} on Naver Booking`,
  },

  sectionTabs: {
    items: "Flowers",
    dateTime: "Date & time",
    reserve: "Request",
  },

  productSection: {
    heading: "Choose your flowers",
    subtitle: (categoryNames) => `Add ${categoryNames} together and reserve them all at once.`,
    error: "Please add at least one item.",
    tabsAria: "Product types",
    listAria: (name) => `${name} list`,
    sortPrice: "By price",
    graduationPickBadge: "🎓 Graduation pick",
    sortRank: "Popular",
    popular: (labels) => `Most popular: ${labels}`,
    photoNote: "* We can't recreate the photos exactly. Please use them as a guide for color and size.",
    moreSite: (name) => `📷 More ${name.toLowerCase()} photos & details`,
    moreSiteSub: "See real examples on the Saesoon website",
    nextCategory: (name) => `See ${name.toLowerCase()}s too`,
  },

  notice: {
    title: "Please read before ordering!",
    showFull: "Read the full note",
    hideFull: "Hide the full note",
  },

  productOption: {
    photoToggle: (name, open) => `${open ? "Hide" : "Show"} ${name} photos`,
    coverAlt: (name) => `${name} main photo`,
    photoCount: (count) => `${count} photos`,
    photoAlt: (name, index) => `${name} real photo ${index}`,
    morePhotos: "More photos",
    morePhotosSub: "Go to the Saesoon website",
    quantity: (name) => `${name} quantity`,
    decrease: (name) => `Remove one ${name}`,
    increase: (name) => `Add one ${name}`,
    /** 상품 제목 위·사진 위 표시 (data/products의 highlight) */
    highlight: { best: "👑 BEST", pick: "👍 Recommended" },
    /** 상품 딱지 (data/products의 sticker) — freeDelivery는 전주 전 지역 10만원 이상 무료배송 기준과 같음 */
    sticker: { freeDelivery: "🚚 Free delivery anywhere in Jeonju!", easyGift: "💝 A thoughtful little gift" },
  },

  dateTime: {
    headingDate: "Date",
    headingTime: "Choose a time",
    sameDayRule: `Same-day orders must be placed at least ${SAME_DAY_LEAD_HOURS} hours before pickup.`,
    closeRule: `After ${ORDER_CLOSE_HOUR - 12} PM, times up to ${ORDER_OPEN_HOUR} AM the next day can't be booked (Sat·Sun·holidays: up to 12 PM).`,
    noSameDay: (dates: string) => `Same-day orders aren't available for ${dates}. Please book by the day before.`,
    errorDate: "Please choose a date.",
    errorTime: "Please choose a time.",
    forEventFirst: "Answer the question above first, then choose a time.",
    errorForEvent: "Please choose whether this is for the ceremony or a regular order.",
    eventQuick: "Special days",
    pickDateFirst: "Choose a date first to see available times.",
    eventSlots: (shortTitle) => `${shortTitle} times`,
    prevMonth: "Previous month",
    nextMonth: "Next month",
    today: "Today",
    dayAria: (month, day, label, isToday) =>
      `${monthsLong[month - 1]} ${day}${label ? `, ${label}` : ""}${isToday ? ", today" : ""}`,
  },

  reserve: {
    heading: "Enter your reservation details",
    ordererName: "Your name",
    ordererNamePlaceholder: "Please enter your name",
    ordererPhone: "Your phone number",
    phonePlaceholder: "010-0000-0000 or +1 000 000 0000",
    phoneTitle: "Please check the phone number. (e.g. 010-1234-5678 or +1 415 555 0100)",
    prefilled: "Filled in from your last booking. Please edit if it's different.",
    prefilledForget: "Clear",
  },

  draft: {
    title: "You have an unfinished booking",
    body: "You can pick up right where you left off.",
    resume: "Continue",
    discard: "Start over",
  },

  chocolate: {
    title: "Add chocolates & plushies",
    description: "Something sweet or something cute to go with the flowers — add as many as you like.",
    /** 초콜릿 칸 안 인형 단품 묶음 제목 (2026-11-17) */
    dollHeading: "Chiikawa plushies",
    /** "함께?" 창에서 인형 아래 초콜릿 묶음 제목 */
    chocolateHeading: "Chocolates",
    photoAlt: (name) => `${name} photo`,
    prompt: {
      title: "Add chocolates or a plush?",
      description: "Chocolates from 1,500 KRW, Chiikawa plushies 8,000 KRW. We wrap them together with the flowers.",
      submitWithout: "No thanks, reserve as is",
      submitWith: (count) => `Reserve with ${count} add-on${count === 1 ? "" : "s"}`,
      close: "Close",
    },
    items: {
      "happyhippo-1": { name: "Happy Hippo × 1", note: "A popular Kinder Happy Hippo on a stick." },
      "ferrero-1": { name: "Ferrero Rocher × 1", note: "Wrapped on a stick to sit in the bouquet." },
      "kinderjoy-1": { name: "Kinder Joy × 1", note: "Comes with a toy — lovely for children." },
      "happyhippo-10": { name: "Happy Hippo × 10", note: "For special days — 10 pieces arranged together." },
      "ferrero-10": { name: "Ferrero Rocher × 10", note: "For special days — 10 pieces arranged together." },
      shoppingbag: { name: "Bouquet carrier bag", note: "Easy to carry and to stand upright." },
      "doll-chiikawa": { name: "Chiikawa plush", note: "Tucked in with the flowers of any bouquet." },
      "doll-hachiware": { name: "Hachiware plush", note: "Tucked in with the flowers of any bouquet." },
      "doll-usagi": { name: "Usagi plush", note: "Tucked in with the flowers of any bouquet." },
      "dollset-chiikawa": { name: "Chiikawa plush + 2 knitted hearts", note: "A plush with two red crocheted hearts, tucked in together." },
      "dollset-hachiware": { name: "Hachiware plush + 2 knitted hearts", note: "A plush with two red crocheted hearts, tucked in together." },
      "dollset-usagi": { name: "Usagi plush + 2 knitted hearts", note: "A plush with two red crocheted hearts, tucked in together." },
    },
    bag: {
      badge: "Add-on",
      points: [
        "A clear carrier bag that fits the bouquet",
        "Easy to carry and store — keeps the flowers from being crushed",
        "Stands upright, handy in a car or at a restaurant",
      ],
    },
  },

  summary: {
    items: "Items",
    itemsEmpty: "Please add items to reserve",
    schedule: "Date & time",
    scheduleEmpty: "Please choose a date and time",
    total: (count) => `${count} item${count === 1 ? "" : "s"} in total`,
  },

  color: {
    label: "Preferred colors",
    options: {
      auto: "Up to the florist",
      bright: "Bright and vivid",
      anniversary: "Suited to an anniversary",
      pink: "Pink tones",
      warm: "Warm tones",
      soft: "Soft, subtle tones",
      other: "Other",
    },
    otherAria: "Describe your preferred colors",
    otherPlaceholder: "Describe the colors you'd like",
  },

  receive: {
    title: "How to receive",
    methods: {
      pickup: { label: "Pick up at the shop", description: "Saesoon Jeonju Innovation City" },
      delivery: { label: "Delivery", description: "We deliver to the address you choose" },
    },
    feeTitle: "The delivery fee is based on the distance to the address. Once you enter the address in the recipient section, it appears in the delivery fee box below.",
    freeRules: {
      institute: (price) =>
        `Institutions such as the Local Government Officials Development Institute, Rural Development Administration and National Institute of Agricultural Sciences, and 77 Gijiro: free delivery on orders of ${price} or more`,
      nearby: (price) => `Iseo-myeon, Jeonju Innovation City, Manseong-dong: free delivery on orders of ${price} or more`,
      jeonju: (price) => `All areas of Jeonju: free delivery on orders of ${price} or more`,
    },
    feeContact: "The delivery fee is paid together with your order.",
    nightSurcharge: (evening, morning) =>
      `Deliveries received at 6–7 PM have a ${evening} surcharge, and at 8 AM a ${morning} surcharge. These are not free even if you meet the free-delivery rules (except deliveries to institutions and schools).`,
    freeTitle: "Free delivery — please check before choosing how to receive",
    ruleMet: "Free delivery",
    ruleShort: (price) => `Free with ${price} more`,
    currentTotal: (price) => `Your order so far: ${price}`,
    pickupFree: "Pickup at the shop has no delivery fee.",
    addressGuide: "Enter the delivery address for bouquets and baskets in the 'Recipient' section below.",
  },

  deliveryQuote: {
    title: "Delivery fee",
    intro: "The delivery fee is based on the distance from our shop. It appears automatically once you enter the address, date and time, and is paid together with your order.",
    tableLine: (rows, perKm, redDay) =>
      `By distance from the shop (weekdays): ${rows} · over 17km: +${perKm} per km · weekends & holidays: +${redDay}`,
    tableRow: (km, price) => `up to ${km}km ${price}`,
    legKm: (km) => `about ${km}km`,
    pickupLabel: "Pickup time (when the driver picks up the flowers at the shop)",
    pickupOption: (time, minutesBefore) =>
      `${time} — ${minutesBefore >= 60 ? `${Math.floor(minutesBefore / 60)}h` : ""}${minutesBefore % 60 ? ` ${minutesBefore % 60}min` : ""} before delivery time`,
    pickupNote: "It must be at least 1 hour before the delivery time. The fee is based on this pickup time, not the delivery time.",
    noPickupOptions: "No pickup time is available now. Please choose a later delivery time.",
    needSchedule: "Please choose the delivery date and time first.",
    needAddress: "Please enter the delivery address in the recipient section below first.",
    calculate: "Calculate delivery fee",
    calculating: "Calculating…",
    legFree: "Free delivery",
    storeCovered: (quick: string, covered: string) =>
      `There's an extra charge for the longer distance. Saesoon covers part of it. (Saesoon pays ${covered} of the ${quick} fee)`,
    total: (price) => `Delivery fee total ${price}`,
    payTotal: (items, fee, total) => `Payment: items ${items} + delivery ${fee} = ${total}`,
    estimated: "This is more than 14 days away, so it's an estimate based on the current time.",
    stale: "The address, time or items changed. Please calculate the delivery fee again.",
    failed: "We couldn't calculate the delivery fee. If you book now, the shop will text you the fee.",
    addressNotFound: (address) => `We couldn't find '${address}'. Please pick it again with [Find address].`,
    busy: "Please try again in a moment.",
    needQuote: "Please press [Calculate delivery fee] first.",
    pickupInvalid: "Please choose the pickup time again (at least 1 hour before delivery, and 30+ minutes from now).",
    changed: (price) => `The delivery fee was recalculated to ${price}. Please check and book again.`,
    testBadge: "🧪 Test-server price (not the real fee)",
  },

  orchidDelivery: {
    title: "How to receive the orchids",
    restaurantTitle: "Orchid delivery restaurant",
    restaurantFree: "Free delivery to restaurants in Jeonju",
    restaurant: "Restaurant",
    restaurantOther: "Other (type the name)",
    restaurantOtherPlaceholder: "Restaurant name or delivery address",
    reservationName: "Name on the restaurant reservation",
    reservationNameOptional: "Name on the restaurant reservation (restaurants only)",
    reservationNamePlaceholder: "Name the table is booked under",
    timeNote: "We'll deliver so the orchids arrive at the restaurant at the date and time you chose.",
    describePickup: "Pick up at the shop",
    describeRestaurant: (restaurant, reservationName) =>
      `Deliver to ${restaurant}${reservationName ? ` · booked under ${reservationName}` : ""}`,
  },

  restaurants: {
    호남각: "Honamgak (호남각)",
    궁: "Gung (궁)",
    고궁담: "Gogungdam (고궁담)",
  },

  recipient: {
    topperMessagePrompt: {
      title: "The topper already carries a congratulations message!",
      body: "Would you still like to add another message? Too many messages can make the flower design look busy.",
      keepNone: "No message, thanks",
      addAnyway: "Add a message anyway",
    },
    title: "Recipient & message",
    guide: "Bouquets come with a printed message card, baskets with ribbon lettering or a small blackboard, and orchids with a blackboard.",
    empty: "Add items to enter recipients and messages.",
    bulkAria: "Change all recipients and messages at once",
    allSame: "All the same",
    allSameDescription: "Enter recipient & message once",
    allSeparate: "Each separately",
    allSeparateDescription: "Enter them for each item",
    mixed: "Some items are set separately. Tap a button to apply to all items.",
    recipientTitle: "Recipient",
    sameRecipient: "Same as previous item",
    sameAsOrderer: "Same as the person booking",
    ordererEmpty: "Please enter your name and phone number above first",
    deliveryRequired: "For delivery, please enter the recipient's name, phone number and address.",
    nameAria: "Recipient name",
    namePlaceholder: "Recipient name (if someone else picks up)",
    namePlaceholderDelivery: "Recipient name",
    phoneAria: "Recipient phone number",
    phonePlaceholder: "Recipient phone 010-0000-0000",
    addressAria: "Delivery address",
    addressPlaceholder: "Delivery address (use [Find address])",
    addressDetailAria: "Address details",
    addressDetailPlaceholder: "Details (building, floor, unit number)",
    addressDetailHint: "Pick the address with [Find address], then write the building/unit number below. (Leave blank if none)",
    addressSearch: "🔍 Find address",
    addressSearchTitle: "Find a Korean road-name address",
    addressSearchClose: "Close",
    addressSearchHint: "Pick the address with [Find address], then add the building/unit number.",
    addressSearchFailed: "Couldn't open the address search. Please type the address yourself.",
    messageTitle: "Message",
    sameMessage: (categoryName) => `Same message as previous ${categoryName.toLowerCase()}`,
    describeEmpty: "Not entered (you'll pick it up)",
    copiedEmptyDelivery: "Please fill in the recipient above first",
  },

  topper: {
    forEventQuestion: (title) => `Are these flowers for the ${title}?`,
    forEventNo: "No, a regular order",
    forEventYesSub: (time) => `Receive at ${time}`,
    forEventNoSub: (from, to) => `Any time ${from}–${to}`,
    senderAria: "Sender name or team name for the topper",
    senderPlaceholder: "Sender's name or team (e.g. General Affairs Team)",
    senderWarning: "⚠️ Not the recipient's name or job title!",
    describe: (sender, course = "") => `Topper · ${[course, sender].filter(Boolean).join(" · ") || "Not entered (the shop will contact you)"}`,
    courseAria: "Course completed, for the topper",
    coursePlaceholder: "Course completed (required, e.g. 고위정책과정)",
  },

  message: {
    typeAria: "Message type",
    types: {
      none: "None",
      memo: "Printed message card",
      ribbon: `Ribbon lettering (two sides, about ${RIBBON_MAX_LENGTH} characters each)`,
      blackboard: `Small blackboard (up to ${BLACKBOARD_MAX_LENGTH} characters incl. spaces)`,
    },
    memoAria: "Message card text",
    memoPlaceholder: "Text to print on the message card",
    ribbonLeftAria: "Ribbon text, one side",
    ribbonLeftPlaceholder: `One side (about ${RIBBON_MAX_LENGTH} characters)`,
    ribbonRightAria: "Ribbon text, other side",
    ribbonRightPlaceholder: `Other side (about ${RIBBON_MAX_LENGTH} characters)`,
    presetsAria: "Blackboard message",
    custom: "Write my own",
    customAria: "Write your own blackboard message",
    customPlaceholder: `Write your blackboard message (up to ${BLACKBOARD_MAX_LENGTH} characters incl. spaces)`,
    writtenInKorean: "Written in Korean:",
    describeNone: "None",
    describeMemo: (text) => `Message card · ${text || "(no text)"}`,
    describeRibbon: (left, right) => `Ribbon · ${left || "-"} / ${right || "-"}`,
    describeBlackboard: (text) => `Blackboard · ${text || "(no text)"}`,
  },

  blackboardPresets: {
    auto: "Leave it to the shop",
    love: "“Thank you for raising us with love. We will build a happy family with trust and care.”",
    devotion: "“Thank you for all your love and devotion. We will live well, giving to each other.”",
    happiness: "“Like the orchid's flower language, we will build a family always full of love and happiness.”",
  },

  payment: {
    legend: "Payment method",
    methods: {
      bank: {
        label: "Bank transfer",
        description: "Confirmed after deposit",
        complete: "Your reservation is complete once the deposit is confirmed.",
      },
      card: {
        label: "Card",
        description: "Corporate card (by phone) · pay at shop",
        complete: "When the shop calls you, please tell us your card number and expiry date. Your reservation is complete once payment is made.",
      },
      paypal: {
        label: "PayPal",
        description: "Overseas · 10% fee",
        complete: "The shop will email you a PayPal payment request. Your reservation is complete once payment is made.",
      },
    },
    cardGuide: [
      "The shop will contact you after checking your reservation.",
      "Tell us your card number and expiry date over the phone and we'll process the payment.",
      "Please do not write your card number in this form.",
    ],
    cardPayerTitle: "Card payer's contact",
    cardPayerDescription: "If the person paying by card has a different number from yours, please enter it below.",
    cardPayerOptions: { same: "Same as the person reserving", other: "Someone else" },
    cardPayerAria: "Card payer's name and phone number",
    cardPayerPlaceholder: "Payer's name and phone (e.g. Kim 010-1234-5678)",
    cashReceiptTitle: "Cash receipt / tax invoice (Korea)",
    cashReceiptOptions: { none: "Not needed", income: "Personal", expense: "Business", taxInvoice: "Tax invoice" },
    cashReceiptInputs: {
      income: { placeholder: "Mobile number 010-0000-0000", title: "Please check the mobile number. (e.g. 010-1234-5678)" },
      expense: { placeholder: "Business registration no. 000-00-00000", title: "Please check the 10-digit business registration number. (e.g. 123-45-67890)" },
      taxInvoice: { placeholder: "Business registration no. 000-00-00000", title: "Please check the 10-digit business (or organization) registration number. (e.g. 123-45-67890)" },
    },
    cashReceiptNumberAria: (label) => `${label} cash receipt number`,
    taxInvoiceCompanyPlaceholder: "Company / organization name",
    taxInvoiceEmailPlaceholder: "Email to receive the tax invoice",
    taxInvoiceNote: "Once payment is confirmed, we will send the tax invoice to this email.",
    naverNote: "To pay with Naver Pay, please book separately on Naver Booking.",
    naverLink: "Go to Naver Booking ›",
    overseasTitle: "Paying from overseas?",
    overseasBody: "You can pay with PayPal. A 10% fee is added to the product and delivery amount.",
    paypalGuide: [
      "After checking your reservation, the shop will send a PayPal payment request to the email below.",
      "A 10% PayPal fee is added to the product and delivery amount.",
    ],
    paypalProducts: "Products",
    paypalFee: (percent) => `${percent}% fee`,
    paypalTotal: "PayPal total",
    paypalEmail: "Email for the PayPal payment request",
    paypalEmailPlaceholder: "name@example.com",
  },

  bankCard: {
    title: "Bank account",
    deadline: (deadline) => `⏰ Please transfer by ${deadline}. Reservations not paid by then are canceled automatically.`,
    bank: "NongHyup Bank (농협)",
    holderNote: (holder) => `${holder} · If the depositor's name differs from the booking name, please be sure to tell us`,
    copy: "Copy",
    copied: "Copied ✓",
  },

  documents: {
    toggle: "I need a quote / transaction statement",
    description: "Check this if your company or organization needs supporting documents. After submitting, you can download the PDF files right away on the completion screen.",
    groupAria: "Documents needed",
    options: { quote: "Quote", statement: "Transaction statement" },
    companyAria: "Company or organization name",
    companyPlaceholder: "Company / organization name (recipient)",
    businessNumberAria: "Business registration number",
    businessNumberPlaceholder: "Business registration no. (optional) 000-00-00000",
    businessNumberTitle: "Please check the 10-digit business registration number. (e.g. 123-45-67890)",
    panelTitle: "Requested documents",
    download: (title) => `⬇ Download ${title} (PDF)`,
    downloading: "Preparing file…",
    downloadNote: "Tap to save the PDF file. On a phone, look in your Downloads folder (Files app on iPhone). Please save it before closing this page.",
    editNames: "✏️ Edit item names on documents",
    editNamesNote: "You can change the item names printed on the quote and statement. Leave blank to keep the original name. Prices and quantities do not change.",
    editNamesClose: "Done editing",
    editNameAria: (original) => `Item name to print instead of ${original}`,
    downloadFailed: `The file could not be downloaded. Please try again; if you opened this inside an app such as KakaoTalk, try Safari or Chrome. If it still fails, please contact the shop (${businessInfo.phone}).`,
    tabsAria: "Document type",
    koreanOnly: "Documents are issued in Korean.",
  },

  complete: {
    title: "Your request has been submitted! 🎉",
    receiptNumber: (no) => `Request no. ${no}`,
    receiptNote: "You'll need this number to look up or cancel. Save it with the buttons below.",
    homeButton: "🏠 Back to home",
    detailsTitle: "Reservation details",
    nextTitle: "What to do next",
    orderer: (name, phone) => `Reserved by ${name} · ${phone}`,
    reminder: "We will text a reminder to the contact number above before your reservation time.",
    paymentMethod: (label) => `Payment · ${label}`,
    cashReceipt: (label, number) => `Cash receipt · ${label} ${number}`,
    taxInvoice: (company, number, email) => `Tax invoice · ${company} ${number} · ${email}`,
    cardPayer: (contact) => `Card payer · ${contact}`,
    cardPayerSame: "Same as the person reserving",
    paypal: (amount, email) => `PayPal total ${amount} · request sent to ${email}`,
    orchidDelivery: (text) => `Orchids · ${text}`,
    receiveMethod: (label) => `How to receive · ${label}`,
    recipient: (text) => `Recipient · ${text}`,
    address: (text) => `Delivery address · ${text}`,
    message: (text) => `Message · ${text}`,
  },

  share: {
    kakao: "Send to myself on KakaoTalk",
    kakaoHint: "In the share window, choose 'Chat with myself' to keep it in your KakaoTalk.",
    other: "Copy details or share with another app",
    copied: "Reservation details copied. Paste them into a chat or note to keep them.",
    failed: "Couldn't share. Please take a screenshot of this screen.",
    title: (shopName) => `[${shopName}] Reservation received`,
    receipt: (no) => `Reservation no. ${no}`,
    receiptNote: "* Keep this number to cancel.",
    items: (first, others) => (others > 0 ? `${first} and ${others} more` : first),
    total: (price) => `Total ${price}`,
    bank: (bank, number, holder) => `Bank transfer: ${bank} ${number} (${holder})`,
    payment: (label) => `Payment: ${label}`,
    lookupButton: "Check or cancel",
    bookButton: "Book flowers",
  },

  submitBar: {
    empty: "Please choose items, a date and a time",
    submit: "Reserve",
  },

  privacy: {
    consentLabel: "[Required] I agree to the collection and use of my personal information",
    consentHint: "Please check this box to complete your reservation",
    consentError: "Not checked yet. Check this box, then tap the reservation button again.",
    showDetails: "Details",
    hideDetails: "Hide",
    items: [
      {
        title: "Information collected",
        body: "Your name and phone number (required); recipient names, phone numbers and delivery addresses, message text, the sender's name or team name and the course completed for a promotion/graduation topper, orchid delivery restaurant and booking name, cash receipt number, tax invoice business number, company name and email, card payer's contact, PayPal request email, company name and business number for documents, and your refund bank name, account number and holder if you cancel after paying (where applicable)",
      },
      {
        title: "Purpose",
        body: "Receiving and confirming reservations, making and handing over or delivering products, confirming payment, issuing cash receipts, quotes and statements, and refunds for canceled reservations",
      },
      {
        title: "Retention",
        body: "Kept for 1 year after the products are handed over, then destroyed (information that must be kept by law is kept for the required period)",
      },
    ],
    refusal: "You may refuse, but then we can't take your reservation online. Please call us or use Naver Booking instead.",
    policyLink: "Read the full privacy policy (Korean) ›",
    marketingLabel: "[Optional] Get text messages about discounts and events",
    marketingBody:
      "We'll send Saesoon discount, event and anniversary news to the booker's phone by text. Data used: booker's name and phone, reservation date and items. Used until you withdraw consent (deleted 2 years after your last reservation). You can book without agreeing, and you can stop the messages anytime by telling the shop.",
  },

  submit: {
    saving: "Saving your request…",
    unavailable: `We can't take online requests right now. Please call ${businessInfo.phone} or use Naver Booking.`,
    failed: `We couldn't save your request. Please try again in a moment or call ${businessInfo.phone}.`,
  },

  chat: {
    open: "💬 Ask us",
    title: "Saesoon FAQ",
    close: "Close",
    intro: "Hi! Tap a question below.",
    more: "See other questions?",
    notListed: "Can't find your question? Feel free to call or message us on KakaoTalk.",
    call: "📞 Call",
    kakao: "💛 KakaoTalk",
    reset: "Start over",
    topics: {
      deliveryFee: "How much is delivery?",
      pickup: "How does pickup work?",
      payment: "How do I pay?",
      location: "Where is the shop and when is it open?",
      deadline: "When do I need to pay by?",
    },
    pickupAnswer: "Before your booked time, we text you a photo of the finished flowers. After that, you can pick them up any time, 24 hours a day, at the self-pickup spot inside the shop by the window (near the counter). A little earlier or later than your booked time is fine.",
    paymentAnswer: "On the form you can choose bank transfer, card or PayPal (from abroad). After booking, a dedicated deposit account or the card payment window opens, and your booking is confirmed automatically once payment is received. For corporate cards, we'll contact you and take payment by phone. Never write card numbers on the form.",
    deadlineAnswer: "Please pay within about 24 hours of booking (shorter if the pickup time is soon). The exact deadline is shown in red on the confirmation screen and in [Check booking]. If payment isn't received by then, the booking is cancelled automatically.",
    coverLine: (min: string, max: string) => `If flowers to one address total ${min} or more, Saesoon pays up to ${max} of the delivery fee.`,
    addressLine: (address: string, landmark: string) => `Address: ${address} (${landmark})`,
  },

  footer: {
    business: { tradeName: "Business name", representative: "CEO", businessNumber: "Business registration no.", phone: "Phone" },
    /** 배달 지역 한 줄 (구글 검색에도 쓰임) */
    area: "Flower delivery in Jeonju & Wanju · Local Government Officials Development Institute (promotion & graduation ceremonies) · 24-hour self-service florist in Jeonju Innovation City",
    /** 상황별 꽃 한 줄 (구글 검색에도 쓰임) */
    occasions: "Bouquets & flower baskets in Jeonju · Birthday, anniversary & proposal flowers · Parents’ Day, Teachers’ Day, graduation & entrance ceremony flowers · Flower baskets for 60th, 70th & 80th birthdays · Phalaenopsis orchids for family-meeting gifts · Promotion & retirement flowers · Corporate florist · Floral decoration & delivery for corporate and public events",
    /** 기념일 꽃 한 줄 (구글 검색에도 쓰임) */
    seasons: "Flowers & delivery for Valentine’s Day, White Day, Rose Day, Pepero Day and Christmas",
    /** 주제별 소개 페이지 링크 (페이지 내용은 한국어 — data/guidePages) */
    guidesTitle: "Flower guides (Korean)",
    guides: {
      occasions: "Birthday, Parents’ Day, graduation & 70th birthday flowers",
      orchid: "Orchids for family-meeting gifts",
      institute: "Flowers for Institute promotion & graduation ceremonies",
      business: "Flowers for corporate & public events",
    },
    privacy: "Privacy policy",
    refund: "Cancellation & refund policy",
  },

  validation: {
    unreadable: "We couldn't read the reservation details.",
    privacy: "Please agree to the collection and use of personal information.",
    ordererName: "Please enter your name.",
    ordererPhone: "Please check your phone number.",
    unknownProduct: "An item is no longer available. Please refresh the page.",
    quantity: "Please check the quantities.",
    duplicateProduct: "An item appears more than once.",
    noItems: "Please add at least one item.",
    schedule: "Please choose a date and time.",
    scheduleClosed: "The selected time can no longer be booked. Please choose another date or time.",
    deliveries: "Please check the recipient and message details.",
    recipientName: "Please enter the recipient's name for delivery.",
    recipientPhone: "Please check the recipient's phone number.",
    recipientAddress: "Please enter the delivery address.",
    topperCourse: "Please enter the course completed for the graduation topper.",
    orchidRestaurant: "Please enter the restaurant name (or address) for the orchid delivery.",
    orchidReservationName: "Please enter the name on the restaurant reservation.",
    cashReceiptPhone: "Please check the mobile number for the cash receipt.",
    cashReceiptBusiness: "Please check the business registration number for the cash receipt.",
    taxInvoiceBusiness: "Please check the business registration number for the tax invoice.",
    taxInvoiceCompany: "Please enter the company name for the tax invoice.",
    taxInvoiceEmail: "Please check the email for the tax invoice.",
    cardPayer: "Please enter the card payer's contact.",
    paypalEmail: "Please check the email for the PayPal payment request.",
    documentCompany: "Please enter the company or organization name for the documents.",
    documentBusinessNumber: "Please check the business registration number for the documents.",
  },

  toss: {
    testNotice: "🧪 This is a Toss Payments review test checkout. No real payment is made and the shop will not process this reservation.",
    bankDescription: "Your own account · auto-confirmed",
    cardDescription: "Personal card now · corporate card · pay at shop",
    bankGuide: [
      "When you tap [Reserve], a deposit account just for this reservation is created.",
      "Your transfer to that account is confirmed automatically. The sender name doesn't need to match.",
      "You can request a cash receipt on the screen where you get the account.",
    ],
    cardKindTitle: "Which card will you use?",
    cardKinds: {
      online: { label: "Personal card", description: "The card payment window opens when you tap [Reserve]" },
      keyin: { label: "Corporate card (manual entry)", description: "We'll call you — please tell us the card number and expiry date" },
      store: { label: "Pay at the shop", description: "Come to the shop after booking and pay at the card terminal" },
    },
    storePay: {
      title: "Please pay at the shop",
      rule: "Please pay within 24 hours of booking (or at least 3 hours before pickup/delivery if sooner). Unpaid reservations are canceled automatically.",
      where: (address) => `Saesoon shop: ${address} (open 24h unmanned; staff Mon–Fri 9am–5pm)`,
      deadline: (deadline) => `⏰ Please pay at the shop by ${deadline}. Reservations not paid by then are canceled automatically.`,
    },
    payNow: "Pay by card",
    payNowBank: "Get deposit account",
    opening: "Opening the payment window…",
    pending: "Payment isn't finished yet. Tap the button below to complete it.",
    pendingBank: "You haven't received your deposit account yet. Tap the button below to get the account for this reservation.",
    cardDone: "✅ Card payment completed.",
    bankWaiting: "Please transfer to the account below. Your deposit is confirmed automatically.",
    bankDone: "✅ Your deposit has been confirmed.",
    accountLabel: "Deposit account for this reservation",
    amount: (price: string) => `Amount to transfer ${price}`,
    dueDate: (text: string) => `Please transfer by ${text} (Korea time)`,
    expired: `The deposit deadline has passed. Please contact the shop (${businessInfo.phone}).`,
    canceled: "The payment has been canceled.",
    receipt: "View receipt ›",
    successTitle: "Your reservation and payment are complete! 🎉",
    successTitleBank: "Reservation received! Only the transfer is left",
    checking: "Checking your payment…",
    failTitle: "The payment was not completed",
    failBody: "Your reservation request has been saved. Pay again with the button below, or later from [Check reservation].",
    failReason: (message: string) => `Reason: ${message}`,
    goLookup: "Go to Check reservation ›",
    goHome: "Back to the reservation page",
    errors: {
      unavailable: `Online payment isn't available right now. Please contact the shop (${businessInfo.phone}).`,
      notFound: "We couldn't find the reservation. Please check it in [Check reservation].",
      notPayable: "This reservation is already paid or can't be paid now. Please check it in [Check reservation].",
      amountMismatch: `The payment amount doesn't match the reservation. Please contact the shop (${businessInfo.phone}).`,
      failed: `We couldn't process the payment. Please try again or contact the shop (${businessInfo.phone}).`,
    },
  },
  graduationTopper: {
    title: "Add a graduation topper (free)",
    badge: "Free",
    desc: (period: string) => `For pickups/deliveries on ${period}, we add a free graduation topper to each flower.`,
    dateHint: (period: string) => `Available when you pick a date between ${period}.`,
    unavailable: (period: string) => `The date you picked can't get a graduation topper (only ${period}).`,
    photoAlt: "Graduation topper photo",
    schoolTitle: "You're getting a graduation topper 🎓",
    schoolLabel: "Which school is the graduation from? (optional)",
    schoolPlaceholder: "e.g. Jeonbuk National University",
    count: (count: number) => `One per flower — ${count} in total.`,
  },
  minPrice: {
    names: { graduation: "Graduation season" },
    period: (name: string, sm: number, sd: number, em: number, ed: number) => `${name} (${sm}/${sd}–${em}/${ed})`,
    upcoming: (period: string, price: string, count: number) =>
      `For pickup or delivery during ${period}, your order must total at least ${price} including add-ons, or contain at least ${count} flower items.`,
    blocked: (period: string, price: string, count: number) =>
      `Your date falls in ${period}. Your order can be booked with a total of at least ${price} including add-ons, or at least ${count} flower items.`,
    conflict: (period: string, price: string, items: string, count: number) =>
      `To book ${items} during ${period}, add items to reach ${price} including add-ons, or order at least ${count} flower items.`,
    server: (period: string, price: string, count: number) =>
      `During ${period}, your order must total at least ${price} including add-ons, or contain at least ${count} flower items.`,
  },
  salePeriod: {
    receiptResumes: (name: string, month: number, day: number) => `${name} can be received from ${month}/${day}. Please choose a later date or remove this item.`,
    ended: (month: number, day: number) => `Sales have ended. (Available for dates up to ${month}/${day})`,
    endedBadge: "Sold out",
    soldOutBadge: "Sold out",
    soldOut: "This item is sold out.",
    soldOutServer: (item) => `${item} is sold out. Please remove it and try again.`,
    blocked: (month: number, day: number) => `Only for pickup/delivery dates up to ${month}/${day}.`,
    conflict: (items: string, month: number, day: number) =>
      `${items}: only for dates up to ${month}/${day}. Please remove it or choose an earlier date.`,
    server: (name: string, month: number, day: number) =>
      `${name}: only for dates up to ${month}/${day}. Please choose the date or items again.`,
  },
};
