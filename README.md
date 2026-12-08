# جعبه لایتنر (Leitner Box)

اپلیکیشن مرور فلش‌کارت با الگوریتم جعبه لایتنر — کاملاً سمت‌کاربر، با React و TypeScript.

## پیش‌نیاز

- Node.js 20+
- pnpm 9+

## نصب و اجرا

```bash
pnpm install
pnpm dev
```

آدرس پیش‌فرض توسعه معمولاً `http://localhost:5173` است.

## اسکریپت‌ها

| دستور | کار |
|--------|-----|
| `pnpm dev` | سرور توسعه Vite |
| `pnpm typecheck` | بررسی تایپ‌ها بدون خروجی باندل |
| `pnpm build` | typecheck + ساخت تولید در `dist/` |
| `pnpm preview` | پیش‌نمایش بیلد تولید |

## ساختار

```text
src/
  types/       مدل داده
  domain/      منطق خالص (لایتنر، cloze، فیلتر)
  storage/     LocalStorage و اعتبارسنجی
  state/       وضعیت برنامه
  pages/       صفحات مسیر
  components/  اجزای UI
  styles/      متغیرها و استایل سراسری
```

## اسناد

- [`PRD.md`](PRD.md) — نیازمندی‌ها و معیار اتمام
- [`AGENTS.md`](AGENTS.md) — قوانین کار با ایجنت و ممنوعیت‌ها

## تحویل

کد در مخزن git با کامیت‌های مرحله‌ای است. `node_modules/` و `dist/` در مخزن نیستند؛ `package.json` و فایل قفل وابستگی‌ها ثبت می‌شوند.
