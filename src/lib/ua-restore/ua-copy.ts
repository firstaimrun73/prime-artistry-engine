/**
 * Ukrainian customer-facing strings for the UA restore experience.
 * Keep natural Ukrainian for ordinary visitors.
 */
export const UA_COPY = {
  nav_signin: "Увійти",
  nav_home: "Головна",
  nav_about: "Про нас",
  nav_studio: "Студія",
  headline: "Відновіть старі фото за хвилину",
  subtext:
    "Видаляємо подряпини, згини та плями. Обличчя залишаються справжніми.",
  upload: "Завантажити фото",
  keep_bw: "Зберегти чорно-біле",
  add_colour: "Додати колір",
  generate: "Відновити за $0.99",
  price_uah: "≈ 41 грн",
  pay_note:
    "Оплата $0.99 USD через PayPal (≈ 41 грн). Одне фото — одна оплата, до двох спроб відновлення.",
  loading: "Аналізуємо фото",
  before: "До",
  after: "Після",
  download: "Завантажити результат",
  retention: "Фото автоматично видаляється протягом 48 годин.",
  error: "Щось пішло не так. Спробуйте ще раз.",
  retry: "Спробувати ще раз",
  retry_note: "Залишилась одна безкоштовна спроба.",
  failed_final:
    "Не вдалося відновити фото після двох спроб. Зверніться в підтримку, якщо потрібна допомога.",
  no_charge: "Оплату не знято.",
  processing: "Відновлюємо фото…",
  success: "Готово",
  support_hint:
    "Напишіть у підтримку з номером замовлення PayPal — ми допоможемо.",
} as const;

export type UaCopyKey = keyof typeof UA_COPY;
