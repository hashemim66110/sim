# سیم — پراکسی سبک برای سرور ایران

این ایمیج Docker یک reverse proxy بسیار سبک مبتنی بر `nginx:alpine` است تا روی سرور/VPS داخل ایران اجرا شود و درخواست‌های سامانه `sim.lsoc.ir` را به `lms14.tvu.ac.ir` فوروارد کند.

## اجرا روی سرور ایران

```bash
cd proxy
docker compose up -d --build
```

## بررسی سلامت

```bash
curl http://localhost:8080/healthz
# خروجی: ok
```

## اتصال دامنه HTTPS (مهم برای کوکی سشن)

برای این که کوکی لاگین (`SameSite=None; Secure`) بین `https://sim.lsoc.ir` و پراکسی کار کند، پراکسی را پشت یک دامنه HTTPS قرار دهید (مثلاً با Caddy یا Nginx + Certbot روی `https://api-sim.lsoc.ir` → `http://127.0.0.1:8080`).

## متغیرهای محیطی

| متغیر | پیش‌فرض | توضیح |
|---|---|---|
| `LMS_HOST` | `lms14.tvu.ac.ir` | دامنه سامانه سمیاد مقصد |
| `ALLOWED_ORIGIN` | `https://sim.lsoc.ir` | دامنه فرانت‌اند مجاز برای CORS |

## اتصال Cloudflare Pages به این پراکسی

پس از بالا آوردن پراکسی روی HTTPS (مثلاً `https://api-sim.lsoc.ir`)، در `public/_worker.js` و `functions/lms/[[path]].ts` مقدار `LMS_ORIGIN` را به آدرس پراکسی خود تغییر دهید و `git push` کنید تا Cloudflare Pages خودکار آپدیت شود.
