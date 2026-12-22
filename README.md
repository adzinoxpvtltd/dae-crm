# Digital Ads Expert CRM

Clients, payments (UPI details), setup/due dates aur WhatsApp reminders (approval ke saath). Database: **Google Sheets**.
Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, Vercel par deploy.

## Upgrade notes (invoice numbers, sessions, limits)

- **Invoice number ab payment ke saath store hota hai** (Payments sheet ka naya `invoiceNo` column). Deploy ke baad **ek baar `npm run setup:sheets` chalao**: ye naya column banata hai aur purani payments par unka abhi dikhta number store kar deta hai. Uske baad client delete ya paid date edit karne se number kabhi nahi badalta.
- **Password badalte hi baaki sab login band ho jate hain.** Deploy ke baad sabko ek baar dobara login karna padega.
- **Login/forgot-password limit** shared rakhne ke liye `.env` me `UPSTASH_REDIS_REST_URL` aur `UPSTASH_REDIS_REST_TOKEN` (ya Vercel KV ke `KV_REST_API_*`) daalo. Bina iske limit sirf ek server instance par chalti hai.
- Sheets reads 4 second ke liye cache hote hain aur Google ke 429 par apne aap retry hota hai. `npm run test:db` demo sheets par payment race aur cell-level update check karta hai.

## Kya-kya bana hai

| Module | Details |
|---|---|
| Login | Email + password (bcrypt), signed HTTP-only cookie (8 ghante), 5 galat attempt par 15 min lock, password change, admin password reset |
| Roles | Owner / Admin / Staff. Permissions server par check hoti hain, role kabhi browser se nahi liya jata |
| Clients | Add/edit/search/filter, Setup date & time, Due date, staff assign, archive, profile (payments, reminders, activity) |
| Monthly amount badalna | Profile par "Change monthly amount": naya amount sirf us date ke baad ke mahino par lagta hai, paid mahine purane rate par rehte hain |
| Pause / Close / Lead | Pause: us dauran naye mahine bill nahi hote. Close: closing date ke baad bill nahi. Lead: activate hone tak bill nahi. Purane dues rehte hain |
| Notes, follow-up, links | Har client par notes (next follow-up date ke saath), documents/links; dashboard par "Follow-ups" |
| Payment edit | Owner/Admin payment edit kar sakte hain, purani aur nayi value activity log me |
| CSV import | Clients > Import CSV: template, check (preview + galtiyan), phir ek saath import (300 tak, duplicate skip) |
| Invoice | Hindi naam aur Rs symbol sahi, GST (CGST/SGST ya IGST), invoice number series (INV-2026-0001) |
| Forgot password | /forgot-password se request, admin Team page par ek-ghante ka single-use link banata hai |
| Backup | Owner: Backup page se sab sheets ka ZIP (CSV) download |
| Monthly billing | Client **Monthly** ho to pehli due date ka din har mahine repeat hota hai (31 tareekh ho to chhote mahine me last date). Payment sabse purane mahine me lagti hai, next due date apne aap aage badhti hai |
| Reports | Mahine-wise Expected vs Received, client-wise aur method-wise breakdown, mahine ka CSV |
| Payments | Amount, method, **UPI payer name + UPI ID**, **payment date & time**, receipt (print/PDF), void (delete nahi hota), duplicate submit protection |
| Reminders | Staff request -> Admin/Owner approve/reject -> WhatsApp click-to-chat (message edit kar sakte ho) -> manually Mark as Sent |
| Team | Staff/Admin banana, role, deactivate, password reset, performance, activity log |
| Dashboard | Totals, overdue, due today, monthly collection, upcoming dues, pending approvals |
| Export | Clients aur Payments CSV (Admin/Owner), date range ke saath |
| Invoice PDF | Payment save hote hi PDF download, due invoice client profile se; `BUSINESS_UPI_ID` set ho to due invoice par UPI QR |
| UI | Dark/Light theme, mobile bottom tabs aur cards, global search (`/` dabao), sortable tables, toast, confirm dialog, field-wise errors, loading skeleton |

Outstanding hamesha `Total - valid payments` se nikalta hai (payment records source of truth), kabhi negative nahi hota.

## Settings page (Owner): business info aur terms badalna

Sidebar me **Settings** (sirf Owner ko dikhta hai). Wahan se badal sakte ho: business ka naam, phone, UPI ID, GST number aur GST %, invoice number prefix, **refund policy**, **monthly work timeline**, "payment ke baad kya hota hai" aur baaki **terms**. Save karte hi naye invoice, receipt aur PDF page 2 me wahi aata hai. "Reset terms to default wording" se mere diye hue default wapas aa jate hain (`lib/terms.ts`).

Settings Google Sheet ke naye **Settings** tab me save hoti hain. Naya code deploy karne ke baad ek baar `npm run setup:sheets` chalao taaki ye tab ban jaye. Jab tak kuch save nahi hota, env variables (`BUSINESS_NAME`, `BUSINESS_UPI_ID`, ...) aur default wording chalte hain.

## Kya kya edit ho sakta hai

| Cheez | Kaun edit karta hai |
|---|---|
| Client ki saari details, billing type, monthly/total amount, first due date, assigned staff | Owner/Admin (staff sirf contact details aur dates) |
| Payment (amount, method, UPI, date, reference) | Owner/Admin (purani aur nayi value activity log me) |
| Notes aur follow-up date, links (edit + delete) | Jisne likha ya Owner/Admin |
| Pending reminder ka message | Jisne request ki ya Owner/Admin |
| Team member ka naam, **email**, role, status, password | Owner/Admin |
| Business info aur terms | Owner |

**Delete aur restore:** client profile par **Delete client** (Owner/Admin) client ko notes, links, reminders aur voided payments ke saath hamesha ke liye hata deta hai. Confirm ke liye client ka naam type karna padta hai. Jis client ki valid payments hain use delete nahi kar sakte: pehle un payments ko void karo, ya client ko Archive karo (paise ka record kabhi galti se nahi jata). **Void ki hui payment** par **Restore** dabane se wo dobara valid ho jati hai (agar client ka balance usse zyada na ho).

**Invoice me naam:** "Recorded by" me Owner ke naam ki jagah **"<Business name> Team"** (jaise Digital Ads Expert Team) aata hai. Staff aur Admin ka apna naam hi dikhta hai.

**Add client page par pehli payment:** "Record a payment now" tick karo, amount/UPI bharo; client aur payment ek saath save hote hain aur invoice PDF seedha download hoti hai.

## Logo badalna

Logo files: `public/brand/dae-lockup.webp` (DAE + naam), `dae-lockup.jpg` (invoice PDF ke liye), `dae-mark-clean.png` (sirf DAE), aur app icons `public/icons/*.png` + `app/icon.png` (favicon). Inhe usi naam se replace kar do. Lockup ka size ratio ~1.97:1 aur mark ka ~2.7:1 rakho.

## Phone / computer par app ki tarah install karna (PWA)

Deploy ke baad site ko HTTPS URL se kholo:

- **Android (Chrome):** menu (3 dots) -> **Install app** ya **Add to Home screen**
- **iPhone (Safari):** Share button -> **Add to Home Screen**
- **Computer (Chrome/Edge):** address bar me install icon -> **Install**

App ke andar bhi **Account page -> Install as an app** card hai (aur jab browser install allow kare to sidebar me **Install app** button aata hai). Option na dikhe to ye check karo: site **https://** par live ho (localhost nahi), Chrome/Safari me khuli ho (WhatsApp/Instagram ke andar nahi), Vercel me **Deployment Protection** band ho (warna manifest 401 deta hai), aur app pehle se install na ho.

Home screen par "DAE CRM" icon aata hai, bina browser bar ke khulta hai, aur icon ko dabakar rakhne par shortcuts milte hain (Add payment, Add client, Reminders). Internet na ho to "You are offline" page dikhta hai. App kuch bhi offline save nahi karta, isliye data hamesha online hi rehta hai.

## Google Sheets setup (ek baar)

1. https://console.cloud.google.com par naya project banao.
2. **APIs & Services -> Library -> Google Sheets API -> Enable**.
3. **IAM & Admin -> Service Accounts -> Create**. Naam: `dae-crm`. Phir us account par **Keys -> Add key -> JSON** download karo.
4. https://sheets.google.com par ek **khali naya Spreadsheet** banao (public mat karna).
5. Spreadsheet ke **Share** me service account ka email (`...@...iam.gserviceaccount.com`) **Editor** banakar add karo.
6. Spreadsheet URL me `/d/` ke baad wali lambi ID copy karo (`GOOGLE_SHEET_ID`).

## Local chalana

```bash
npm install
cp .env.example .env.local     # phir values bharo (JSON file se client_email aur private_key)
npm run setup:sheets           # tabs aur headers apne aap ban jate hain
OWNER_NAME="Aapka Naam" OWNER_EMAIL=you@example.com OWNER_PASSWORD='StrongPass123' npm run bootstrap:owner
npm run dev                    # http://localhost:3000
```

`SESSION_SECRET` banane ke liye: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

Owner account sirf `bootstrap:owner` se banta hai (public registration nahi hai). Doosra owner banane se script mana kar deti hai.

## GitHub + Vercel deploy

1. GitHub par **private** repository banao, aur code push karo (`.env.local` aur JSON key kabhi commit mat karo, `.gitignore` me block hai).
2. https://vercel.com -> **Add New Project** -> GitHub repo import karo.
3. **Environment Variables** me ye 5 add karo: `GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` (poori key, `\n` ke saath), `SESSION_SECRET`, `BUSINESS_NAME`.
4. **Deploy** dabao.
5. Deploy ke baad login karke test karo: client add karo, sheet me row aani chahiye.

## Demo mode (sirf local preview ke liye)

Google Sheet ke bina UI dekhna ho to:

```bash
MOCK_SHEETS=1 npm run dev     # local-data/ ke backup CSV memory me, koi asli sheet touch nahi hoti (login: Preview#2026)
```

Login: apni backup wali email se (jaise Users.csv me hai) aur password `Preview#2026` (ya `MOCK_PASSWORD` env). Backup CSV files `local-data/` folder me rakhni hain (git-ignored). Ye mode `npm run build` / Vercel par **kabhi active nahi hota** (production me ignore hota hai).

## Owner ka password bhool jaye

Owner ke upar koi admin nahi hota, isliye apne computer se:

```bash
OWNER_EMAIL=you@example.com OWNER_PASSWORD='NewStrongPass123' npm run reset:owner
```

(PowerShell: `$env:OWNER_EMAIL="..."; $env:OWNER_PASSWORD="..."; npm run reset:owner`)

## Speed

- Har page ke saare Google Sheets reads **ek hi API call** me hote hain (pehle 3-6 alag call).
- `vercel.json` me function region **Mumbai (`bom1`)** set hai, taaki India se request chhoti ho. Vercel me Settings -> Functions me region check kar lena.
- Login lookup 15 second yaad rakha jata hai; user deactivate ya role change ka asar usi server par turant, baaki par 15 second me.
- Activity log ki likhai response ke baad hoti hai, user ko wait nahi karna padta.
- Demo mode me slow Sheets simulate karne ke liye: `MOCK_SHEETS=1 MOCK_LATENCY_MS=400 MOCK_LOG_CALLS=1 npm run dev`.

## Optional env variables

| Variable | Kaam |
|---|---|
| `BUSINESS_UPI_ID` | Aapki receiving UPI ID. Set hone par due invoice PDF par "Pay by UPI" QR aata hai |
| `BUSINESS_PHONE` | Invoice ke header me phone number |
| `GST_RATE` | Jaise `18`. Set hone par invoice par GST lines aati hain. Recorded amount GST-inclusive maana jata hai |
| `BUSINESS_GSTIN` | Aapka GST number (invoice header). Client ka GST number client form me |
| `INVOICE_PREFIX` | Invoice number ka prefix, default `INV` |

## Sheet tabs

`Users`, `Clients`, `Payments`, `Reminders`, `AuditLog`. Headers row 1 me hain. **Sheet me manually columns na hatao/badlo**; data dekhna ya download (.xlsx) karna safe hai.

## Commands

| Command | Kaam |
|---|---|
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (finance, permissions, validation, WhatsApp URL, CSV, dates) |
| `npm run build` | Production build |

## Security checklist

- [x] Passwords bcrypt (cost 12); hash kisi response/log me nahi jata
- [x] Signed HTTP-only, SameSite cookie; role/active status har request par database se
- [x] Sab data operations server par; Google credentials sirf env variables me
- [x] Zod validation har form par; formula-injection se bachav (RAW write + CSV escape)
- [x] State-changing kaam Server Actions se (Next.js Origin check built-in)
- [x] Login lockout (account) + IP throttle; safe error messages; audit log
- [x] Security headers (X-Frame-Options, nosniff, Referrer-Policy)
- [ ] Spreadsheet sirf service account ke saath share ho, ye aapko check karna hai

## Jo abhi nahi bana / limitations

- **Reports** me date range, mahine-wise revenue aur method/client breakdown hai. Staff-wise performance report aur client ledger PDF nahi hain.
- **Invoice PDF** poora English me hai (standard font Helvetica), amount `Rs. 1,000.00` ki tarah. Client/business ka naam Hindi me ho to sirf wo naam Noto Sans Devanagari (`assets/fonts`, OFL licence) se likha jata hai; doosri scripts ke akshar `?` dikhenge. Har receipt aur invoice par **"All payments are non-refundable."** likha aata hai (text `lib/config.ts` me `REFUND_POLICY`).
- **Backup** automatic nahi hai (Google Drive me service account file nahi bana sakta). Owner Backup page se ZIP download karta hai; Google Sheet ki "Version history" bhi chalti rehti hai.
- **Forgot password** email nahi bhejta; admin ko notice milta hai aur wo link bhejta hai (email service ke bina).
- **Payment refund/adjustment** alag tab me nahi; correction ke liye payment **void** hota hai (reason ke saath, audit me).
- **Settings page** nahi hai; business ka naam `BUSINESS_NAME` env se aata hai.
- Sirf **Indian mobile numbers** validate hote hain (10 digit, +91).
- IP throttle server memory me hai (Vercel par instances ke beech share nahi hota); account lockout sheet me save hota hai, wahi asli suraksha hai.
- Google Sheets ek simple database hai: do log ek hi second me ek hi record badlen to last write jeetta hai. Chhoti team ke liye theek hai; bade scale par `lib/db.ts` ko Supabase/PostgreSQL se badal sakte ho (baaki app nahi badlegi).
- Google Sheets API ki limit ~300 reads/minute hai; chhoti agency ke liye kaafi.
- **Live Google Sheet ke saath end-to-end test abhi nahi hua** (credentials mere paas nahi hain). Logic ke unit tests, typecheck, build aur login/redirect smoke test pass hain.


## Design, motion and course wording (latest)

- **Course, not service:** the business sells a *Meta Ads Course* on a *Monthly Plan*. Invoices, the client page and the client form show `Meta Ads Course` (`serviceName()` in `lib/utils.ts`). Old rows that still say "Meta Ads Service" (or hold a stray number) are shown with the new name; saving a client stores it. The page-2 terms/timeline wording lives in the Settings page, edit it there.
- **UI:** collapsible sidebar, notification bell (`/api/notifications`), breadcrumbs, animated counters, live ticker (has a pause button), route transitions. All motion is turned off by `prefers-reduced-motion`.
- **Local preview data:** `MOCK_SHEETS=1 npm run dev` reads the CSV backup from `local-data/` (git-ignored and excluded from deploys through `.vercelignore` and `outputFileTracingExcludes`).

### Sheet me purana service naam badalna (ek baar)

Pehle Backup page se backup download karein, phir `.env.local` ke saath:

```
npm run rename:service          # sirf preview, kuch nahi likhta
npm run rename:service:apply    # sheet me "Meta Ads Service" -> "Meta Ads Course"
```

Lagbhag 25 clients me ek-do minute lagte hain (Google ki limit ke liye har client ke beech 3 second ka gap).

## Obsidian Luxury redesign

- Design notes, audit, QA and implementation reports: `docs/redesign/`
- Colours and type are tokens in `app/globals.css`; components should not hard code colours.
- Search everything with `/` or `Ctrl+K`.
- Preview without real data: `MOCK_SHEETS=1 MOCK_DATA_DIR=tests/fixtures/demo-data npm run dev`, then sign in as `owner@demo.test`, `admin@demo.test` or `staff@demo.test` with `Preview#2026`. Without `MOCK_DATA_DIR`, a backup in `local-data/` is used if present.
