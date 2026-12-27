<div align="center">

<img src="public/logo.svg" alt="لوگوی سیم" width="72" height="72" />

# سیم — سامانه یادگیری مدرن

بازنویسی مدرن، سریع، متن‌باز و بدون بک‌اند برای سامانه آموزش مجازی **سمیاد** (`lms14.tvu.ac.ir`)

[مشاهده نسخه زنده](https://sim.mortezah.ir) · [کانال تلگرام انجمن](https://t.me/montazeri_computer) · [وب‌سایت انجمن](https://lsoc.ir) · [مستندات تحلیل سمیاد](LMS_ANALYSIS.md)

</div>

---

## معرفی

**سیم** یک رابط کاربری مدرن ساخته‌شده با **React 19**، **TypeScript**، **Tailwind CSS v4** و **Vite** است که بدون نیاز به سرور بک‌اند یا دیتابیس جداگانه، مستقیماً از طریق یک پروکسی هم‌دامنه (`/lms/`) با سامانه سمیاد ارتباط برقرار می‌کند.

تمام پردازش‌ها، رمزنگاری اطلاعات ورود سریع و مدیریت وضعیت جلسات در مرورگر کاربر انجام می‌شود و هیچ اطلاعاتی در سرور واسط ذخیره نمی‌گردد.

---

## ویژگی‌ها

- **ورود سریع و امن (Quick Login):** ذخیره رمزنگاری‌شده اطلاعات ورود روی مرورگر با **AES-GCM 256-bit** و کلید غیرقابل‌استخراج (`CryptoKey`) در `IndexedDB`.
- **داشبورد دروس و مدیریت ترم‌ها:** نمایش دروس با خلاصه تعداد جلسات و آزمون‌ها، جستجوی آنی و ذخیره انتخاب ترم و جستجو در URL (`?term=`).
- **هایلایت و ورود خودکار به کلاس:**
  - کلاس‌های درحال برگزاری یا نزدیک به شروع (کمتر از ۳۰ دقیقه) به صورت خودکار هایلایت شده و در ابتدای لیست قرار می‌گیرند.
  - امکان تنظیم **ورود خودکار** برای کلاس‌هایی که تا ۲ ساعت دیگر شروع می‌شوند با نوار پایدار پایین صفحه (Dock).
  - مدیریت جلوگیری از مسدودسازی پنجره بازشو (Popup Blocker) هنگام باز کردن لینک کلاس.
- **صفحه جزئیات درس:** انیمیشن جابه‌جایی (Hero Transition)، تب‌های انیمیشنی (`همه`، `جلسات`، `آزمون‌ها`، `تکالیف`، `فایل‌ها`، `گفتگو`) و دکمه بازگشت سازگار با دکمه Back مرورگر.
- **پروفایل کاربری:** ویرایش مشخصات، آپلود تصویر پروفایل و تغییر رمز عبور (همگام‌سازی خودکار با Quick Login).
- **تجربه کاربری یکپارچه:** پشتیبانی کامل از RTL، فونت `Vazirmatn`، حالت روشن/تیره، انیمیشن‌های نرم `300ms`، کش در حافظه (Stale-While-Revalidate) و Pull-to-Refresh اختصاصی برای موبایل.

---

## معماری

پروژه هیچ بک‌اند یا دیتابیس مستقلی ندارد و از یک الگوی ساده **SPA + Reverse Proxy** استفاده می‌کند:

- در حالت توسعه (`bun run dev`): پروکسی داخلی **Vite** مسیر `/lms/*` را به سامانه سمیاد هدایت می‌کند.
- در حالت پروداکشن (**Docker**): کانتینر `nginx:alpine` هم فایل‌های بیلدشده فرانت‌اند را سرو می‌کند و هم مسیر `/lms/` را به سمیاد پروکسی می‌زند.

> نکته: به دلیل محدودیت دسترسی برخی IPهای خارجی (مثل لبه‌های Cloudflare) به سرورهای دانشگاهی ایران، نسخه Docker باید روی یک سرور داخل ایران اجرا شود.

---

## پیش‌نیازها

برای اجرای لوکال یکی از ابزارهای زیر کافی است:

- **[Bun](https://bun.sh/)** (برای توسعه و بیلد محلی)
- یا **Docker** و **Docker Compose** (برای اجرای آماده و پروداکشن)

---

## اجرای محلی (Development)

```bash
git clone https://github.com/hashemim66110/sim.git
cd sim

# نصب وابستگی‌ها
bun install

# اجرای سرور توسعه روی http://localhost:5173
bun run dev
```

اسکریپت‌های کاربردی دیگر در `package.json`:

| دستور | توضیح |
| --- | --- |
| `bun run dev` | اجرای سرور توسعه Vite روی پورت `5173` |
| `bun run typecheck` | بررسی خطاهای TypeScript بدون تولید خروجی |
| `bun run build` | بررسی تایپ‌ها و بیلد نسخه پروداکشن در پوشه `dist/` |
| `bun run preview` | پیش‌نمایش محلی پوشه `dist/` |

---

## اجرا با Docker

پروژه به صورت یک ایمیج یکپارچه Docker (شامل بیلد فرانت‌اند و Nginx پروکسی) بسته‌بندی شده است:

```bash
git clone https://github.com/hashemim66110/sim.git
cd sim

# ساخت و اجرای کانتینر روی پورت 8080
docker compose up -d --build
```

پس از اجرا:

- برنامه در آدرس `http://localhost:8080` در دسترس خواهد بود.
- مسیر بررسی سلامت سرویس (Health Check): `http://localhost:8080/healthz` (خروجی: `ok`).

برای استفاده مستقیم از ایمیج منتشرشده در GitHub Container Registry:

```bash
docker pull ghcr.io/hashemim66110/sim:latest
docker run -d --name sim -p 8080:80 --restart unless-stopped ghcr.io/hashemim66110/sim:latest
```

---

## نحوه تغییر لینک سامانه سمیاد

به‌صورت پیش‌فرض این پروژه برای واحد استانی خراسان رضوی (`https://lms14.tvu.ac.ir`) تنظیم شده است. اگر قصد دارید **سیم** را برای سرور سمیاد دانشکده یا استان دیگری راه‌اندازی کنید، آدرس `lms14.tvu.ac.ir` را در این **۳ فایل** جایگزین کنید:

### ۱. حالت توسعه (`vite.config.ts`)

می‌توانید بدون تغییر کد، با متغیر محیطی `VITE_LMS_TARGET` اجرا کنید:

```bash
VITE_LMS_TARGET=https://lmsXX.tvu.ac.ir bun run dev
```

یا مقدار پیش‌فرض را در خط ۵ فایل `vite.config.ts` ویرایش کنید:

```ts
const LMS_TARGET = process.env.VITE_LMS_TARGET || 'https://lmsXX.tvu.ac.ir';
```

### ۲. حالت پروداکشن و Docker (`nginx.conf`)

در بلوک `location /lms/` فایل `nginx.conf` تمامی موارد `lms14.tvu.ac.ir` را با دامنه جدید جایگزین کنید:

```nginx
location /lms/ {
    proxy_pass https://lmsXX.tvu.ac.ir/;
    proxy_ssl_server_name on;
    proxy_set_header Host lmsXX.tvu.ac.ir;
    proxy_set_header Referer https://lmsXX.tvu.ac.ir/;
    proxy_set_header Origin https://lmsXX.tvu.ac.ir;
    ...
    proxy_redirect https://lmsXX.tvu.ac.ir/./ /lms/;
    proxy_redirect https://lmsXX.tvu.ac.ir/ /lms/;
    proxy_redirect http://lmsXX.tvu.ac.ir/ /lms/;

    proxy_cookie_domain lmsXX.tvu.ac.ir $host;
    proxy_cookie_path ~*^/.* /;
}
```

### ۳. پارسر لینک‌های نسبی (`src/services/lmsParser.ts`)

در تابع ساخت لینک کامل فایل‌ها/محتواها در `src/services/lmsParser.ts` (حدود خط ۲۴۷)، دامنه را به‌روزرسانی کنید:

```ts
return `https://lmsXX.tvu.ac.ir/student/${href.replace(/^\.\//, '')}`;
```

برای اطمینان از اینکه هیچ ارجاع قدیمی باقی نمانده است:

```bash
grep -rn "lms14\|tvu\.ac\.ir" src/ nginx.conf vite.config.ts
```

پس از تغییر در `nginx.conf` یا `src/`، ایمیج Docker را مجدداً بسازید:

```bash
docker compose up -d --build
```

---

## ساختار پروژه

```text
.
├── .github/workflows/
│   ├── docker.yml          # بیلد ایمیج GHCR و دیپلوی خودکار روی سرور
│   └── pages.yml           # دیپلوی نسخه استاتیک روی GitHub Pages
├── public/
│   └── logo.svg            # لوگوی انجمن علمی / Favicon
├── src/
│   ├── components/         # صفحات و کامپوننت‌های رابط کاربری
│   ├── context/            # ToastContext و AutoJoinContext
│   ├── hooks/              # هوک‌های سفارشی (useAutoJoin و ...)
│   ├── services/           # ارتباط با سمیاد (lmsApi.ts) و DOM parser (lmsParser.ts)
│   ├── types/              # تایپ‌های TypeScript
│   └── utils/              # کش SWR، تبدیل تاریخ جلالی، ذخیره‌سازی رمزنگاری‌شده
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── vite.config.ts
└── LMS_ANALYSIS.md         # مستندات کامل بررسی روت‌ها و درخواست‌های سمیاد
```

---

## مشارکت (Contributing)

از هرگونه پیشنهاد، گزارش باگ یا ارسال Pull Request استقبال می‌کنیم. برای مشارکت:

1. مخزن را **Fork** کنید.
2. یک برنچ جدید از `master` بسازید:
   ```bash
   git checkout -b feat/your-feature-name
   ```
3. تغییرات خود را اعمال کرده و از سالم بودن تایپ‌ها و بیلد مطمئن شوید:
   ```bash
   bun run typecheck
   bun run build
   ```
4. تغییرات را با پیام واضح کامیت کنید:
   ```bash
   git commit -m "feat: add your feature description"
   ```
5. برنچ را پوش کرده و یک **Pull Request** باز کنید.

> لطفاً از ارسال یا کامیت کردن هرگونه اطلاعات شخصی، شماره دانشجویی واقعی، رمز عبور، کوکی یا فایل‌های محیطی در کد و PRها خودداری کنید.

---

## امنیت و حریم خصوصی

- درخواست‌های ورود و دریافت اطلاعات بدون واسطه دیتابیس به سرور سمیاد ارسال می‌شوند.
- در قابلیت **ورود سریع**، نام کاربری و رمز عبور تنها با رضایت کاربر و به‌صورت رمزنگاری‌شده با `AES-GCM` روی مرورگر خود کاربر ذخیره می‌شود.
- برای گزارش آسیب‌پذیری‌های امنیتی، لطفاً از طریق کانال‌های ارتباطی انجمن علمی اطلاع دهید.

---

## ارتباط با ما

- **کانال تلگرام انجمن علمی کامپیوتر:** [t.me/montazeri_computer](https://t.me/montazeri_computer) (`@montazeri_computer`)
- **وب‌سایت انجمن علمی کامپیوتر دانشکده شهید محمد منتظری:** [lsoc.ir](https://lsoc.ir)
- **مخزن گیت‌هاب:** [github.com/hashemim66110/sim](https://github.com/hashemim66110/sim)

<div align="center">
ساخته‌شده با ❤️ توسط <a href="https://lsoc.ir">انجمن علمی کامپیوتر دانشکده شهید محمد منتظری</a>
</div>
