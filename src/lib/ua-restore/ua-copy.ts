/**
 * Exact Ukrainian customer-facing strings for the UA restore experience.
 * Do not invent, translate, or "fix" these strings.
 * If a new string is needed, ask the product owner for the exact text.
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
  pay_note: "Оплата в доларах через PayPal. Одне фото — одна оплата.",
  loading: "Аналізуємо фото",
  before: "До",
  after: "Після",
  download: "Завантажити результат",
  retention: "Фото автоматично видаляється через 24 години.",
  error: "Щось пішло не так. Спробуйте ще раз.",
  refund: "Кошти повернуто.",
  no_charge: "Оплату не знято.",
} as const;

export type UaCopyKey = keyof typeof UA_COPY;
