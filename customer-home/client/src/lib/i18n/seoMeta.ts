import type { LanguageCode } from "./languages";

export interface SeoMetaItem {
  title: string;
  description: string;
}

export const SEO_META: Record<LanguageCode, SeoMetaItem> = {
  ko: {
    title: "코웨이 공식대리점 온라인 쇼룸 | 렌탈 맞춤 상담",
    description: "코웨이 공식대리점 정수기, 공기청정기, 비데, 매트리스 온라인 쇼룸. 최저 렌탈료와 다양한 혜택을 확인해보세요.",
  },
  en: {
    title: "My Home Rental Guide | Choose Home Appliances in 3D Space",
    description: "Experience Coway home appliances in 3D space and check package rental discounts.",
  },
  ms: {
    title: "Panduan Sewaan Rumah Saya | Pilih Barangan Rumah dalam Ruang 3D",
    description: "Alami barangan rumah Coway dalam ruang 3D dan semak diskaun pakej sewaan.",
  },
  th: {
    title: "คู่มือเช่าเครื่องใช้ไฟฟ้าในบ้าน | เลือกเครื่องใช้ไฟฟ้าในรูปแบบ 3D",
    description: "สัมผัสประสบการณ์เครื่องใช้ไฟฟ้า Coway ในรูปแบบ 3D พร้อมรับส่วนลดแพ็กเกจเช่าสุดคุ้ม",
  },
  id: {
    title: "Panduan Sewa Rumah Saya | Pilih Peralatan Rumah dalam Ruang 3D",
    description: "Jelajahi peralatan rumah Coway dalam ruang 3D dan dapatkan diskon paket sewa.",
  },
  vi: {
    title: "Hướng Dẫn Thuê Thiết Bị Gia Đình | Trải Nghiệm Không Gian 3D",
    description: "Khám phá các thiết bị gia dụng Coway trong không gian 3D và nhận ưu đãi giảm giá gói thuê.",
  },
  zh: {
    title: "我的家居租赁指南 | 在3D空间体验选购家电",
    description: "在3D空间预先体验Coway精选家电，查看组合租赁优惠。",
  },
  ja: {
    title: "マイホームレンタルガイド | 3D空間で選ぶ家電",
    description: "3D空間でCowayの家電を体験し、セットレンタル割引特典をご確認ください。",
  },
};
