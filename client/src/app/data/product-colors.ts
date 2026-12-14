export type ProductColorPattern = 'tiger' | 'leopard' | 'zebra' | 'snake' | 'cow';
export interface ProductColor { hex: string; name: { ar: string; en: string }; pattern?: ProductColorPattern; }
const color = (hex: string, ar: string, en: string, pattern?: ProductColorPattern): ProductColor => ({
  hex, name: { ar, en }, ...(pattern ? { pattern } : {}),
});

export function productColorBackground(color: ProductColor): string {
  switch (color.pattern) {
    case 'tiger':
      return 'repeating-linear-gradient(128deg, #171311 0 3px, #c87825 3px 6px, #e6b45e 6px 9px, #191512 9px 11px, #f1d28c 11px 14px)';
    case 'leopard':
      return 'radial-gradient(ellipse at 28% 32%, #24160f 0 12%, #52351e 13% 19%, transparent 20%), radial-gradient(ellipse at 72% 68%, #24160f 0 13%, #52351e 14% 20%, transparent 21%), radial-gradient(ellipse at 76% 25%, #24160f 0 10%, #52351e 11% 18%, transparent 19%), #d2a36a';
    case 'zebra':
      return 'repeating-linear-gradient(132deg, #171717 0 3px, #f5f0e6 3px 7px, #171717 7px 10px, #fff 10px 14px)';
    case 'snake':
      return 'radial-gradient(ellipse at 50% 50%, #c4cba9 0 22%, #57664c 24% 31%, transparent 33%) 0 0 / 10px 8px, radial-gradient(ellipse at 50% 50%, #a6b28d 0 22%, #57664c 24% 31%, transparent 33%) 5px 4px / 10px 8px, #75846a';
    case 'cow':
      return 'radial-gradient(ellipse at 28% 35%, #24211f 0 16%, transparent 18%), radial-gradient(ellipse at 72% 68%, #24211f 0 19%, transparent 21%), radial-gradient(ellipse at 78% 22%, #24211f 0 10%, transparent 12%), #f1ece2';
    default:
      return color.hex;
  }
}

export const PRODUCT_COLOR_GROUPS = [
  { title: 'الألوان الأساسية والمحايدة', colors: [
    color('#111111', 'أسود', 'Black'), color('#FFFFFF', 'أبيض', 'White'),
    color('#F5F0E6', 'أوف وايت', 'Off white'), color('#F1E4CF', 'كريمي', 'Cream'),
    color('#D8BE9D', 'بيج', 'Beige'), color('#BFA89A', 'نود', 'Nude'),
    color('#A59082', 'تاوب', 'Taupe'), color('#8E9297', 'رمادي', 'Grey'),
    color('#44464B', 'فحمي', 'Charcoal'), color('#17243D', 'كحلي', 'Navy'),
    color('#805236', 'بني', 'Brown'), color('#C18A50', 'هافان', 'Tan'),
    color('#B62032', 'أحمر', 'Red'), color('#7B1637', 'نبيتي', 'Burgundy'),
    color('#2C674F', 'أخضر', 'Green'), color('#2E63AC', 'أزرق', 'Blue'),
  ] },
  { title: 'درجات عصرية وهادئة', colors: [
    color('#452B24', 'بني شوكولاتة', 'Chocolate'), color('#8A6250', 'موكا', 'Mocha'),
    color('#C9A99B', 'لاتيه', 'Latte'), color('#941F3A', 'كرزي', 'Cherry'),
    color('#F4AFC1', 'بيبي بينك', 'Baby pink'), color('#FF7FA4', 'وردي', 'Pink'),
    color('#D91969', 'فوشيا', 'Fuchsia'), color('#B47D8A', 'روز ترابي', 'Dusty rose'),
    color('#C8B2DC', 'لافندر', 'Lavender'), color('#69416F', 'موف', 'Mauve'),
    color('#A9C7DF', 'أزرق سماوي', 'Sky blue'), color('#4D718B', 'أزرق جينز', 'Denim'),
    color('#00AFB0', 'تركواز', 'Turquoise'), color('#A8B7A0', 'سيج', 'Sage'),
    color('#B8C997', 'فستقي', 'Pistachio'), color('#71774B', 'زيتوني', 'Olive'),
    color('#F0E3A0', 'أصفر زبدة', 'Butter yellow'), color('#E4B744', 'مستردة', 'Mustard'),
    color('#E88C50', 'برتقالي', 'Orange'), color('#C85C2B', 'طوبي', 'Terracotta'),
    color('#D7B66E', 'ذهبي', 'Gold'), color('#BFC3C7', 'فضي', 'Silver'),
    color('#BE8B7D', 'روز جولد', 'Rose gold'), color('#94703D', 'برونزي', 'Bronze'),
  ] },
  { title: 'نقوش رائجة', colors: [
    color('#D49332', 'نقشة تايجر', 'Tiger print', 'tiger'),
    color('#9B7447', 'نقشة ليوبارد', 'Leopard print', 'leopard'),
    color('#292929', 'نقشة زيبرا', 'Zebra print', 'zebra'),
    color('#647064', 'نقشة جلد ثعبان', 'Snake print', 'snake'),
    color('#E8E1D5', 'نقشة بقري', 'Cow print', 'cow'),
  ] },
];
