# Dashboard Progress

| Phase                                                          | Status | Date       |
| -------------------------------------------------------------- | ------ | ---------- |
| D0 — Project setup, login and layout                           | Done   | 2026-10-01 |
| D1 — Super Admin: branches, branch admins, staff, company info | Done   | 2026-10-01 |
| D2 — Master data screens                                       | Done   | 2026-10-01 |
| D3 — Stock and manufacturing screens                           | Done   | 2026-10-01 |
| D4 — Customers, doctors and appointments                       | Done   | 2026-10-01 |
| D5 — Consultation, clinical records and prescriptions          | Done   | 2026-10-01 |
| D6 — POS sales and printing                                    | Done   | 2026-10-01 |
| D7 — Accounts, reports and dashboards                          | Done   | 2026-10-01 |
| D8 — Polish and deployment                                     | Next   |            |

## Fewer automatic reloads (2027-01-02)

- The staff realtime ping no longer refreshes the `stock` tag, so the Inventory Report, stock balances, stock in/out lists, batches, items and store receipts stop reloading when any branch changes stock or a patient sends a chat. Badges and the request lists still refresh.
- Home (Dashboard, Booked today, Top products) polls every 2 minutes instead of every minute, only while the tab is visible, and no longer reloads each time the window gets focus.

## Consultations: appointment status after completing (2027-01-02)

- Marking a consultation completed or open again also refreshes the appointment lists (`appointments` tag), since the server moves the appointment between booked and completed.

## Doctors: fresh names after an edit (2027-01-02)

- Editing or deleting a doctor also refreshes the appointment and visiting doctor lists (`appointments`, `visiting-doctors` tags).

## Patients: fresh names after an edit (2027-01-02)

- Editing or deleting a patient also refreshes the appointment and sale lists (`appointments`, `sales` tags), so the patient profile tabs show the new name.

## Appointments: summary filters and payment cache (2027-01-01)

- The appointment summary cards follow the Patient ID and Booked on filters too.
- Booking, payment, refund, edit and delete of an appointment refresh the account balances and reports (`account-sheets`, `reports` tags), not only the appointment lists.

## View Sales: New / Repeat sale filter (2027-01-01)

- View Sales has a New & repeat filter (`customerType`): New sale = the patient's first sale, Repeat sale = the patient bought before.

## Current month by default on more pages; Booked on label (2027-01-01)

- Audit Log, Customers, View Sales and Patient History open on the current month when clicked from the sidebar or the home quick links (menu items with `currentMonth`, link from `menuHref`; the dates come from `currentMonthQuery` in `src/lib/format.ts`).
- Customers has a Registered on date filter (`from`/`to` on `GET /branch/patients`).
- Customers: typing a search or a patient ID clears the Registered on dates, so old patients are found. A date can be picked again after searching.
- Appointments: the entry date filter shows a Booked on label next to the date.

## Reports open on the current month (2027-01-01)

- Every report opened from the Reports page (Delivery Report too) starts with the current month (first to last day) in the date filter. The dates can still be changed or cleared.

## Home: animate once per visit, steady numbers (2026-12-30)

- `AnimateInView` plays once, the first time the section scrolls into view after the page opens, then stops watching; scrolling back no longer replays it.
- `AnimatedMoney` keeps the width of the final amount (an invisible copy in the same grid cell), counts in whole rupees with tabular digits, and shows the exact amount at the end, so cards and rows no longer shift or flicker while counting.

## Follow-ups: blue rows for lab results uploaded (2026-12-30)

- Super Admin, Treatment plan filter = Labs ordered: rows with `labResultsUploaded` are blue (`bg-info-soft`), ahead of the green follow-up done colour.

## Receive a return: unlabelled pieces and Expired (2026-12-30)

- Receive a return: a labelled product sold without labels shows a "without label" quantity (up to `unlabelled`) next to the label picker, so old sales can be returned. The Exchange dialog follows the same rule.
- Reason Expired is back in the form and in the returns filter.

## Exchanges of online orders (2026-12-30)

- `src/features/returns/exchange-parts.tsx`: Exchanges panel on a dispatched online sale (Branch Admin, dispatcher, Super Admin) with the Exchange dialog: quantities sent back (labels picked from the sold labels), new products and quantities, server quote (sent back, new products, difference), account of the money moved, refund-the-difference tick when cheaper, extra payment (method, account, sender details) when dearer. Cards and the `/exchanges` page show status, money, the return and the new sale; the Super Admin approves or rejects, a waiting exchange can be deleted.
- Menu item Exchanges (badge `exchanges`), return reason label Exchange.

## Blank page after a deploy (2026-12-30)

- `vercel.json` no longer rewrites `/assets/*` to `index.html`, so a missing old chunk is a 404 instead of HTML with the wrong MIME type. HTML is sent with `Cache-Control: no-cache`, hashed assets as immutable.
- `public/boot-recover.js` (loaded before the app) reloads the page once when a build file fails to load, which fixes the white page when a tab still runs the previous build.

## Reports: Appointment type filter; Accountant doctor and account filters (2026-12-30)

- Appointments and Appointment payments reports have an Appointment type filter (Main / Repeat visit).
- Accountant now loads the Doctor and Account options from `/branch/reports/appointment-payments/filters`, like Payments & Sales, on both reports.

## Dashboard: no flicker on section filters, animate in view, Dates start today, thin scrollbar (2026-12-30)

- By Branch and Revenue contribution keep showing the last figures (slightly faded) while a new period loads, instead of a skeleton.
- Bars and amounts animate each time the section scrolls into view (`AnimateInView`), and from the old to the new figure when the filter changes.
- Picking Dates selects today right away.
- Top products list uses a thin theme scrollbar (`scrollbar-thin` utility in `index.css`) with more room right of the bars.
- Booked today shows Al-Latif Center (online sales) as its own row.

## Prescription dose locked for all; By Branch online card follows its period; animated bars and amounts (2026-12-30)

- Prescription builder: catalog items show their dose and instructions read only for every role (no dose or how-to-use inputs).
- By Branch: the Online sales card uses the section's own Month / Dates filter.
- By Branch and Revenue contribution: bars grow from the left on mount and amounts count up (`components/shared/animated-value.tsx`: `useGrowIn`, `useCountUp`, `AnimatedMoney`); off when the system asks for reduced motion.

## Treatment history: Imaging tab (2026-12-30)

- Treatment history shows an Imaging tab (imaging added in the doctor app). Editing a plan's medicines or blood work keeps its imaging (`plan-sheet.tsx`).

## Patient flags Bitter and Overseas; every Other item in the follow-ups Treatment plan filter (2026-12-30)

- Patient Flags add Bitter and Overseas (`visit-categories.ts`); the Follow-up Patients flag filter lists them too.
- Follow-up Patients Treatment plan filter shows the whole Other group: Labs ordered, Imaging ordered, Lifestyle counseling, Referred to specialist (`clinical-filters.tsx`).

## Consultation: Clinical Remarks carried from the last filled visit (2026-12-29)

- Clinical Remarks start from the latest earlier visit that has remarks filled in, not just the latest visit. Visits with only an appointment remark (an empty Clinical Remarks made by the posSoft remarks fix) are skipped, so a follow up opens with the last real remarks, editable before saving. `consultation-page.tsx` (`carriedFrom`).

## Follow-ups: Referred to specialist in the Treatment plan filter (2026-12-29)

- Super Admin's Treatment plan filter on Follow-up Patients also offers Referred to specialist.

## Appointment report Entered By; follow-ups New / Follow up filter (2026-12-29)

- Appointment Report: Entered By column and "Entered by" filter.
- Follow-up Patients (Super Admin): "New / Follow up" filter on the type of the last visit.

## Audit Log page (2026-12-29)

- Organization → Audit Log (`/admin/audit-log`, Super Admin): tabs All, Chats, Appointments, Patients & clinical, Sales, Inventory, Finance, Staff & settings, Other; filters for dates, action, record, staff and branch; search by number, name or id. Clicking a row opens the entry with the before/after values (changed fields highlighted).

## Appointments report branch filter; Entered by options for Super Admin (2026-12-29)

- Appointment Report: Accountant and Payments & Sales get the All branches filter and see every branch by default (Payments & Sales take their doctor list from the appointment payment filters).
- Doctor sales "Entered by": Super Admin without a branch gets the staff of every branch (sends `branchId=''`), not the Super Admin Stock.

## Follow-up patient: open an appointment, Payment column (2026-12-29)

- The Appointments table on the follow-up patient page has a Payment column (money received) and a View button; clicking a row or the button opens the appointment in its own branch, and Back returns to the patient.

## Doctor sale report: Sr., 500/1000 rows, Entered By (2026-12-29)

- The Doctor sales report shows a Sr. column, offers 500 and 1000 rows per page (`pageSizes` on the report and on `DataTable`), and has an Entered By column with an "Entered by" filter (staff from `GET /branch/reports/doctor-sales/filters`).
- Receive a return: the refund amount starts empty, so only the money actually given back is entered.

## Ask Dr. Shawana branch switch (2026-12-28)

- Branch form: "Receives Ask Dr. Shawana" switch (clinic branches only; one branch at a time). Patient Requests shows the category as "Ask Dr. Shawana".

## Remove an appointment payment from Edit, end time on other branches (2026-12-28)

- Edit appointment: each saved payment has Remove next to Edit (with confirm, `appointmentPayments.delete`), using the existing `DELETE /branch/appointments/:id/payments/:paymentId`. Setting an amount to 0 is not allowed, so a wrong payment is removed instead.
- Other branches and All Appointments show the time as start with "to <end>" below, like the main Appointments list.

## Patient Chats: reply and tags (2026-12-28)

- The Super Admin can reply on Patient Chats (text, PDF or photo, voice note, reply to a message). Own messages show "You", another Super Admin's show "Super Admin · as <doctor>". The Awaiting reply tab became Tags: it lists every patient tag that has chats (colour, count); picking one lists those chats. The doctor's Patient Messages marks Super Admin replies with a "Super Admin" label (the doctor app too).

## Patient Chats for the Super Admin (2026-12-28)

- The Super Admin menu item Patient Activity is gone (its page file removed); Patient Chats (`/patient-chats`, `all-chats-page.tsx`) takes its place. It shows totals (chats, patients, doctors, awaiting doctor reply), a list of every patient-doctor chat with search, a doctor filter and an Awaiting reply tab, and a read-only thread with the patient and doctor in the header, day dividers, sender names, files, voice notes, meeting cards and a link to the patient profile. The follow-up patient page keeps its activity details.
- Patient Chats has three tabs: All chats, Awaiting (only chats where the patient sent the last message, with the count for all doctors or the chosen doctor) and Tags. With a doctor chosen the Tags tab shows only that doctor's own tags, and changing the doctor clears the chosen tag.
- Follow-up Patients: the Last visit column and the last visit filter use `lastVisit` (the latest completed appointment). Under it the prescription number shows, with its date when it is not the same day; rows without a prescription say No prescription yet.
- Follow-up Patients with All patients: the date filter is Any appointment date (every patient with an appointment in the range, cancelled too, like All Appointments).
- Follow-up Patients: the Super Admin and doctors get a Follow up done filter (`appointment=visited`: the next appointment after the latest prescription is completed), in every mode. The Last visit cell no longer shows the appointment in the range.
- Patient Requests has a category filter (all-branch view). The Super Admin opens it on Ask Dr. Shawana; All categories or another category shows the rest. The menu item now shows for the Super Admin in every selected branch (a warehouse too), and All branches really lists every branch (the list, the request sheet and its save send an empty `branchId` so the selected branch is not added). The request sheet shows an error with retry instead of loading forever when it cannot open. The Super Admin gets the status and reply form there in every branch (the clinic view-only rule for the Super Admin does not apply to patient requests).
- Dashboard By Branch and Revenue contribution each have their own Month / Dates switch (`section-period-filter.tsx`): Month keeps the month picker, Dates picks any range up to today (the backend period limit applies). Clearing it follows the dashboard dates again.
- Prescription builder: a doctor ticks catalog items only; a ticked item looks the same as an unticked one (name and dose line, no inputs, How to use not repeated since the group shows it). Other roles can still edit the dose and How to use. The backend enforces it too.

## Country list never falls back to one country (2026-12-28)

- The patient form's Country list comes from api.geocoded.me in the browser. When that request failed (network, blocker), the list showed only the current value (Pakistan) until a reload (reported for the Appointment Management role). A built-in list of every country (`country-codes.ts`, names from `Intl.DisplayNames`) is now used when the request fails or returns nothing, for every role.

## Follow-up carries the last visit (2026-11-23)

- On a follow-up consultation, every section now starts from the patient's most recent previous visit (as editable form defaults), with the current visit's own values taking precedence per field. Before, the carry-over was skipped whenever a section already had any saved data, so follow-ups on imported visits showed their own sparse data instead of the earlier visit's. `startFrom` in `consultation-page.tsx` now pre-fills for follow-ups even over existing data; the clinical-remarks plan stays per-visit (`NOT_CARRIED`). On save, the filled-in values persist.

## Report pagination (2026-11-23)

- Report tables (Patient history, Monthly sale / Sale products, and every other report) now paginate like the list tables: `DataTable` gained `clientPagination` (slices the already-loaded rows by the list's page/pageSize and shows the page controls) and `searchable` (reports hide the table's own search box, they have their own filters). The totals row moved to the persistent `totalsRow` footer so it shows on every page and stays out of the count. The Sr No. column now counts across pages.

## Doctors page across all branches (2026-11-23)

- The Doctors screen is now `scope: 'any'`, so a super admin opens it without picking a branch and sees every doctor with a new Branch (code) column. Create, edit and delete are hidden in that all-branches view (they need a branch); pick a branch to manage. A branch staff member still sees only their branch.

## Sr No. counts from the oldest (2026-11-23)

- `serialColumn({ page, pageSize, total, newestFirst })`: when a list shows the newest first (the default sort), the oldest record is 1 and the newest has the highest number, so numbers stay with the record across pages. Other sorts number rows from the top.
- Used on Customers and Employees (`-createdAt`), Bank & cash accounts (`-date`) and the Accounts balance report.

## Sr No. columns and report skeleton (2026-11-23)

- New shared `serialColumn(list, skip?)` (`src/components/shared/serial-column.tsx`): a "Sr No." column that keeps counting across pages.
- Added to Customers, Employees, Bank & cash accounts and the Accounts balance report (`serial: true` in `reports-config.ts`; the totals row gets no number).
- Newest first by default: Employees sort by `-createdAt` for every role, Bank & cash accounts by `-date`. Customers already used `-createdAt`.
- `DataTable` draws 6 skeleton columns while the columns are not known yet, so report pages (Sale products and the rest) show skeleton rows while loading.

## 2026-11-19 — API types refreshed

- `schema.d.ts` regenerated for `planId` on chat messages; no screen changes.

## 2026-11-19 — Plans tab on the patient profile

- New **Plans** tab (for roles that see clinical records) shows the plans of treatment written in the doctor app: date, doctor, plan text, medicines with dose and blood tests, newest first, with an Updated badge when a plan was edited. Read only.

## 2026-11-19 — API types refreshed

- `schema.d.ts` regenerated for the patient treatment plans endpoint; no screen changes.

## 2026-11-19 — API types refreshed

- `schema.d.ts` regenerated for plan medicines and blood tests; no screen changes.

## 2026-11-19 — API types refreshed

- `schema.d.ts` regenerated for the doctor app treatment plans; no screen changes.

## 2026-11-19 — API types refreshed

- `schema.d.ts` regenerated for the doctor app plan of treatment endpoint; no screen changes.

## 2026-11-18 — Product images from the API

- CSP img-src allows `https://api.dsmclinics.com` and `https://staging-api.dsmclinics.com`, where product images are served from R2.

## 2026-11-18 — R2 file links allowed

- `vercel.json` CSP allows `https://*.r2.cloudflarestorage.com` in img, media, connect and frame sources so payment proofs, medical records and voice notes from Cloudflare R2 open in the dashboard.

## 2026-11-16 — Branch to branch stock requests

- New request sheet has "Ask stock from": the Super Admin stock or any other branch; the catalog and availability follow the choice.
- The requests list shows the asking branch and From columns. The source branch admin sees the request and sends it with Send stock after approval; only the asking branch can edit or withdraw.
- Incoming stock and the receiving receipt show where the stock was sent from.

## 2026-11-16 — Cleaner returned GDN rows, dispatch date, inventory Sr.

- GDN report: a returned order is a muted row with a grey edge, a small RETURNED tag under the invoice, the amount and received struck through, and "Not counted in totals" under the status; the line across the row is gone.
- View Sales: under the Dispatched badge only the date shows.
- Inventory report: Sr. column (the total row has none).

## 2026-11-16 — C-Section count fix, clearer returned GDN rows, returns filter

- C-Section keeps its own cell width; How many can be cleared and retyped (it commits when the number is 1–10).
- GDN report: a returned order has a darker grey row with one line through the middle of the whole row and a dark Returned · not counted badge; a new filter shows All orders, Without returns or Returned only.

## 2026-11-16 — Medical history: how many C-Sections

- Ticking C-Section asks How many (1–10) and shows one Year box per C-Section; other surgeries keep one checkbox and one year.

## 2026-11-16 — Returned GDN rows, Sr. on sales, truncated names

- GDN report: an order with a return stays in the list, greyed and struck through with "Returned · not counted", and is left out of the order, piece and money totals (screen and Excel).
- View Sales: Sr. column, newest on top with the highest number; the Customer column shows only the name.
- New shared TruncatedText (components/shared/truncated-text.tsx): cuts a long value with … and shows the full text in a tooltip only when it is cut. Used for customer and patient names in Sales, GDN, Returns, Replacements, Patient requests, Patient history and Prescriptions.

## 2026-11-16 — Scan targets, branch codes, all sales in the return picker, write off on returns

- Stock out for a request: each line shows "N of M scanned" against the approved quantity, before and after the first scan (green when complete).
- Branch columns (Sales, Staff, Stock requests, Discount requests, Write-offs, Patient requests) show only the branch code; the name is in the tooltip.
- Receive a return: the sale picker loads 25 sales at a time and loads more as you scroll, instead of stopping at 10 (Combobox gained onEndReached / loadingMore).
- Return inspection: every return can be written off (removed from inventory). Damaged returns keep Send to lab and Remove from inventory; other returns show Write off.

## 2026-11-15 — Inventory report: write-off columns for the Super Admin

- Super Admin view: Written off in branches and Written off (Super Admin) next to the other columns, so Stock in − Sent − written off = Super Admin stock and Sent − Sold + Returned − written off = Now in branches. A branch view and the per-branch sheet show Written off too; the Show: Written off filter covers both.

## 2026-11-15 — View Sales: Entry by column

- New Entry by column, as posSoft: the time the sale was entered and who entered it. Date stays the day the money came in.

## 2026-11-15 — POS: sale date cannot be typed for a new sale

- A new sale shows its Sale date read-only, taken from the payment date; to change it, change the payment date. Editing a saved sale still allows the date.

## 2026-11-15 — Count by label at the store; receipts print what was missing

- Store receipts: Count & confirm lists every label of a Lab Officer entry; scan what arrived, mark the rest Missing or Damaged (they go under observation); unlabelled lines keep the received quantity. Confirmed receipts show the held labels.
- Transfer receiving receipt and store receipt print: Sent/Arrived/Missing/Damaged per product and a table of the held labels with their observation numbers.

## 2026-11-15 — Received transfers show arrived pieces; write-off filters

- A received transfer shows Sent, Arrived (sent minus held) and the missing or damaged labels, linking to Under observation.
- Write-offs page filters: reason, product, branch (Super Admin) and a date range, next to the status tabs and search.

## 2026-11-15 — Expired only where it is true, return status in the list

- Report write-offs and batch write-off: Expired shows only for a batch that is past its expiry date; otherwise Damaged and Lost (and stock count adjustment on the batch). Sheet title is "Report damaged or lost stock".
- Returns list: Expired is gone from the reason filter and the page text; the status reads what is open, e.g. "1 in quarantine", "1 at the lab", "1 awaiting inspection".

## 2026-11-15 — Under observation: every branch for the Super Admin

- /branch/stock-holds is an overview path: the Super Admin sees and decides the held pieces of every branch whichever branch is picked (before, a Multan piece was hidden while another branch was selected).
- The page opens on All, the active tab is filled with the primary colour, Expired is gone from the reason filter, and one date-range picker replaces the two date boxes.
- A return item in quarantine now reads "In quarantine" so it is not mixed up with the Under observation page.

## 2026-11-15 — Return outcomes and Warehouse Keeper write-offs

- Return inspection: Expired removed from Other; Send to lab and Remove from inventory show only on returns whose reason is Damaged.
- Warehouse Keeper sees Write-offs in the menu and can report stock to write off.

## 2026-11-15 — Receive by count, under observation and write-off details

- Incoming stock: "Count & receive" opens a dialog listing every label of the transfer; scan what arrived, mark the rest Missing or Damaged with a note. Receive is blocked until every piece is marked.
- Put pieces under observation: scan several labels in one go; Expired is no longer a reason.
- Under observation page: compact rows, a side sheet with every detail on row click, Decide for the Super Admin too, the new Back to Super Admin stock decision and Sent back tab, filters for reason, product and dates.
- Write-offs page: compact rows and a side sheet with the full record, labels and the decision, with Approve/Reject for the Super Admin.

## 2026-11-15 — Damaged returns: send to lab or remove

- Return inspection: "Send to lab" (new) and "Remove from inventory" (was Damaged). An item at the lab shows "At the lab · waiting for the lab to repair or remove it".
- New page Returns at the Lab (/lab-returns) for the Lab Officer and the Super Admin in warehouse mode, with a badge: Waiting and Done tabs, Repaired (back to the branch stock) or Cannot fix (removed), each with a note.
- Labels show the new At the lab status and Sent to the lab event. Types regenerated.

## 2026-11-15 — Sale date from the payment, inventory Show filter

- POS: a new sale's "Sale date" follows the payment date (the earliest payment), so a sale entered today for money received earlier is dated that day; the entry time still shows as Entry date.
- Inventory report: the first filter is now "Show", with Booked orders, Stock in, Stock out, Sold, Returned, Written off, Replaced, In stock and Out of stock; the totals follow the filter.

## 2026-11-15 — Product stock page: Stock in apart from returns

- The cards are now Stock in (matches the Stock in list), Returned & other in, Out and Closing, instead of Total in / Total out. Each counts the net of its movement types, so an edited stock in or sale does not count twice; the hints list what each card is made of.

## 2026-11-15 — Inventory: every movement explained

- Inventory report shows Written off and Replaced next to Returned, so Stock in − Stock out − Sold + Returned + Written off − Replaced adds up to Total stock.
- On a product's stock page, Total in and Total out list what they are made of (for example "11 received · 2 returned" and "4 sold · 2 write-off").

## 2026-11-14 — View Sales: Return column

- The Refund column is now Return: a sale with a return shows "Returned" (or "N returned" when only part came back) and under it the money refunded, or "No refund". The footer still totals the refunds. Types regenerated.

## 2026-11-14 — GDN report: Received column

- The GDN table has its own Received column next to Amount: the money received, with what is still left in red under it; the footer totals it the same way. Amount shows only the order total and its payment badge.

## 2026-11-14 — View Sales keeps the full sale after a return

- Net amount no longer drops after a refund: it shows the money received, and the refund stays in the Refund column and in Returns. The refund leaves the account picked in the return form ("Paid from", any receiving account of the branch). Types regenerated.

## 2026-11-14 — Sale products report includes partly paid sales

- The monthly Sale products report now also shows partly paid sales (backend change); the report description says so.

## 2026-11-14 — View Sales: Net amount shows the money received

- Net amount now comes from the API as received minus refunds: a sale of 9,000 paid 8,500 shows 8,500 with Remaining 500. Types regenerated.
- The Payment column shows a partly paid sale as Paid with the amount still due under it (for example "500 due"). The sale itself stays partly paid, so it still counts as pending and in the dues lists.

## 2026-11-14 — Sales payment-method filter, GDN pieces and money received

- View Sales: new "Cash & online" filter (`method`), next to the payment status filter.
- GDN report: the footer shows the pieces (total quantity of every item) next to the order count, and the amount column shows Received and Left. A partly paid order shows what was received and what is left; the Excel export adds Pieces, Received and Remaining.

## 2026-11-14 — Appointment money report: tabs follow the current state

- New tab **Remaining due**: one row per completed appointment that still owes part of its fee.
- **Bookings** shows only bookings with no payment yet; once money comes in they leave this tab.
- **Advance** shows only advances whose visit is not completed yet; completed ones live in Completed, GDN and Remaining due.
- **Advance** shows every payment of an appointment that is not completed yet (a visit date that passed without being marked completed stays here); a payment that cleared the fee reads "Paid in advance".
- New tab **Paid on visit day**: money taken on the visit date.
- **Received from previous visits** (was Dues received) and **Paid on visit day** count only completed appointments; Received from previous visits is every payment after the visit date, part or full.
- **Completed appointments** shows only completed appointments whose visit date is in the period (services delivered).
- Summary cards are unchanged and still count the money received in the period.

## 2026-11-14 — Calendar boxes across the hour and all appointments by default

- Calendar (day and week): a short appointment that crosses the hour (e.g. 6:57–7:07 PM) now gets its full box; every hour it touches is stretched, not only the first.
- Appointments list shows main appointments and repeat visits together by default. The filter offers All appointments, Main appointments and Repeat visits.

## 2026-11-14 — GDN tab: Due instead of Advance paid

- Appointment money report, GDN tab: a completed visit that is partly paid shows **Due** (the rest is owed by the patient) instead of Advance paid, on screen and in the Excel export. Other tabs keep Advance paid. Rows are unchanged.

## 2026-11-13 — Replacement approvals and replacements without a return

- New Replacements page (`/replacements`, sidebar item with badge) replaces the Returns page tab: filters status and with/without return, row actions Approve / Reject (Super Admin), Send (stock branch), Open sale, Open return, Delete.
- Sale detail: Replacements panel with "Replacement request" (products of the sale, reason, note, optional photos). Return detail: "Request replacement".
- Cards show number (`<invoice>.1`), status, reason, return link, files and the Super Admin note. Label scanning moved to Send.

## 2026-11-12 — Replacements on returns

- Return form offers "Damaged on arrival" and "Expired on arrival".
- Return detail has a Replacement panel: Send replacement (branch admin, dispatcher, super admin) with quantities up to what came back, label scan for office sales, note and date; pending ones can be sent or deleted.
- Returns page has tabs Returns / Replacements; the Replacements list shows status and lets the dispatcher send waiting ones.
- Stock ledger and batches show the new movement type "Replacement".

## 2026-11-12 — Repeat visits only behind their filter

- Appointments table shows main appointments only by default (`repeat=false`), so the count matches the paid visits used for tax.
- The filter has one option, "Repeat visits", which lists only APP#x.y visits (fee 0, booked from a completed appointment). The calendar still shows every visit.

## 2026-11-12 — Slip file name and scroll in sheet dropdowns

- Prescription print and the public slip set the page title to "<patient name> - Prescription slip", so Save as PDF suggests that file name (`useDocumentTitle`).
- `Combobox` popover is modal, so the list scrolls with mouse wheel and touchpad inside sheets (Book appointment patient picker). Same for the scanned labels popover in the stock document sheet.

## Lab records read by AI on upload (2026-11-11)

- Uploading a lab record, or adding files to one, reads it with AI straight away: a toast shows the progress and how many values went to Blood work for which dates. If AI fails the record stays saved and the toast says why. The manual Read report (AI) buttons stay for re-reading.

## Consultation starts in one click (2026-11-10)

- Opening a visit's consultation for the first time starts it straight away (for anyone who may create consultations), so Start consultation on the appointment no longer leads to a second Start button. The empty page with its button stays only when the start fails, the visit is cancelled or the user cannot create one.

## Prescription logo, family Hypertension (2026-11-10)

- The printed prescription carries the DSM logo (src/assets/mainLogo.png) beside the doctor's name in the letterhead.
- Medical history, Family history: Hypertension added to the conditions.

## Prescription doctor, doctor calendar, None surgery (2026-11-10)

- New prescription: when the doctor cannot be changed (from a consultation, an existing prescription or a doctor's own login) the doctor shows as read-only text, so the name appears at once instead of an empty disabled list that needed a refresh.
- My appointments opens for doctors in the week view. Day and week cards show start and end time. The New badge is filled, Follow up stays outlined, so the two are told apart at a glance.
- Medical history, Surgical history: a None option that clears the surgeries (and is cleared by ticking one), with no year.

## Appointment calendar: own column, no overlaps (2026-11-10)

- A doctor's calendar shows only their own column in the day view.
- Day and week views grow an hour when it holds short or many appointments, so every slot is tall enough to read, and appointments at the same time sit side by side instead of on top of each other. Hovering shows the patient and the full time. Each appointment in the day and week views carries a New, Follow up or Repeat badge, as in the list. A legend under the toolbar explains that the card colour is the status (booked, completed, cancelled) and the badge is the visit type.

## Prescription date follows the visit (2026-11-10)

- A new prescription opened from a consultation, or from Add prescription on an appointment, starts on the appointment date instead of today; it can still be changed.

## Stock history: batches beside labels (2026-11-10)

- The product stock page shows a Batches panel next to Labels (full width when the product has no labels): every batch once, in stock first and soonest expiry first, with expiry, mfg, quantity left of received and status; the batch that goes out first is marked. Clicking a batch filters Movements and batches to it (a chip clears it); the arrow opens the batch page. Uses the existing batches list, no new table.

## Earliest batch first while scanning (2026-11-10)

- The counter sale, the dispatch dialog, bulk dispatch and the stock out sheet (stock request sending) refuse a label of a later batch at scan time and name the batch to use first, counting the labels already scanned in the same entry.

## Defaults: GDN All, doctor home and calendar, appointment boxes (2026-11-10)

- GDN report opens on All for the Super Admin (Online and Office stay one click away).
- Doctor home: Today's appointments (start and end time, patient, number, type, status, links to each visit) takes the place of Monthly revenue next to the revenue split, and Monthly revenue moves below at full width.
- My appointments opens for doctors in the calendar, month view; List and Day stay one click away. Other roles keep the list.
- Appointments list: the Date column shows only the date (no weekday). Patients list: the Patient column shows only the name, since Phone has its own column.
- The three boxes on Appointments count every date until a date range is picked (they no longer default to this month).

## Repeat visits (2026-11-09)

- Book appointment has a Repeat visit switch for an existing patient: choose one of the patient's completed appointments and the new one is numbered APP#4.1, 4.2, with no fee, no type choice and no payments. Completed appointments also get a Repeat visit action in the list and a button on the detail page.
- The appointments list now sorts by number, newest first (APP#13.1 above APP#13), cuts long patient names with a tooltip, and its three boxes follow every filter (doctor, status, online/physical, type, BHRT, repeat, search) and the dates; cancelled count only when the status filter asks for them.
- The appointment payments page description is shortened to two lines.
- Numbers read APP#4.1 everywhere (list, detail, calendar, print slip, status dialogs, consultation, visit history, patient profile, public history); the detail page links Repeat of APP#4. The appointments list shows Appointments, Repeat visits and New patients for the chosen dates (this month by default) and filters Main only or Repeat visits.

## Appointment payments: Bookings, Dues received and the paid breakdown (2026-11-09)

- Bookings shows only appointments not completed yet; completed ones live in Completed appointments.
- Dues received shows only payments after the visit that cleared the fee; part payments after the visit stay in Advance.
- GDN now holds only completed visits (paid or not) of the period plus the dues of earlier completed visits received in it; bookings and upcoming visits stay out.
- Advance holds only payments that left the fee part paid. A payment that clears the rest of the fee (after an advance, even before the visit, or after the visit) moves to Dues received and counts as Received.
- Dues received holds every payment that made the fee fully paid, also a full payment in one go before the visit.
- In Dues received, clicking Fully paid opens a breakdown of every payment of that appointment: date, advance or dues, amount, method, paid so far and remaining.

## Under observation (2026-11-07)

- Dispatch dialog: Report issue next to the scan box and an eye button on each scanned label put a piece under observation with a reason and note; the piece leaves the scanned list and the order's held pieces show below the table. Stock request sheet: the Warehouse Keeper gets Report issue while sending, and everyone sees the held pieces of the request.
- New Under Observation page (sidebar with badge for the Super Admin, the Warehouse Keeper and the Dispatch Department): tabs by status, search, and a Decide dialog (release, write off, send to supplier, note required) for the Warehouse Keeper and the Dispatch Department admin. Quarantine labels now read Under observation everywhere.

## Appointment payments: GDN follows the period filter (2026-11-07)

- Today's GDN is now GDN and follows All / Day / Month: the visits of the period (their bookings, advances and visit payments, plus visits with no entry in the period from the new visits list) and the dues of earlier visits received in the period. Refunds stay in their own tab; All entries does not show the visit lines.

## Appointment payments: completed means doctor-completed, Today's GDN tab (2026-11-07)

- Entry shows Completed as soon as the doctor completed the visit, paid or not. The Completed appointments tab lists one line per completed appointment (its latest entry, so Paid so far / Remaining / Status are current).
- New Today's GDN tab: every entry dated today (dues of previous visits paid today too) plus today's visits that have no entry today (their latest entry). In the Day view it follows the chosen date.

## P&L products: discount column and sales sidebar (2026-11-07)

- The Products table shows the sale price before discount and a Discount column (also in Excel).
- Clicking (or Enter on) a product row opens a side sheet (profit-loss-product-sheet.tsx) with sold, list value, discount, revenue, cost and profit, a branch split when all branches are shown, and every invoice and return of the product in the period.

## API types for /auth/logout-all (2026-11-07)

- Regenerated schema.d.ts after the backend added POST /auth/logout-all. No UI uses it yet.

## Login without Supabase Auth, refresh token in a cookie (2026-11-07)

- The access token now lives only in memory; the refresh token is an HttpOnly cookie set by the API (requests to /auth/login, /auth/refresh and /auth/logout send credentials and X-Auth-Transport: cookie). localStorage keeps only a dsm.signedIn flag; the old dsm.session entry is removed on load.
- A reload refreshes through the cookie before the first call; tokens are renewed 30 s before they expire. Refreshes are serialised across tabs with navigator.locks, and logging out in one tab logs out the others.
- Log out calls POST /auth/logout so the server session really ends.

## Appointment payments: two entry types, no Sales tab (2026-11-06)

- Entry column shows only Booking (fee unpaid or partly paid) or Completed (doctor completed and fee fully paid), plus Refund; the payment state stays in Status.
- Sales tab removed; the active tab is filled with the primary colour.

## Appointment payments: Sales only when fully paid, Dues received and Completed tabs (2026-11-06)

- A visit payment or dues payment that leaves the fee unpaid now counts as Advance (tab, card, footer, Excel); Sales holds only the payment that clears the fee.
- New tabs: Dues received (payments after the visit day) and Completed appointments (doctor completed, fee cleared by that entry).

## No default periods, cash accounts only for cash (2026-11-06)

- Payment fields list only cash sheets for Cash and only bank sheets for Online (no fallback to every account); a note shows when none exists.
- Inventory report and generic reports start with all dates ("All dates" placeholder). Appointment payments opens on All (Day and Month still there); the Collections tab and card are now Sales; the method column shows the account only for online payments.
- Stock In list has no Files column (Stock Out keeps it).

## Numbered pagination, appointment ledger names, payment date limit (2026-11-06)

- New PageNumbers (Previous, 1 2 3 … last pages, Next) used by DataTable, label batches, GDN report and appointment payments.
- Appointment payments: entries are Booking, Advance, Visit payment (paid on the visit day), Dues received (paid after it) and Refund; the Balance tab and card are now Collections (visit payments + dues, no advance).
- Payment forms (shared payment-fields) do not take a future date (max today and a schema check); TextField takes max.

## GDN report by day, month or date range (2026-11-06)

- GDN report has a Day / Month / Date range toggle (?mode=month&month=YYYY-MM or ?mode=range&from&to); headings, cards, Excel title and file name follow the period.

## Stock in without attachments, paste image, P&L month table (2026-11-06)

- Stock In form and entry sheet no longer show Attachments; stock in is sent as JSON. Stock Out keeps attachments.
- ImageUpload (product, bundle, doctor) has a Paste image button and takes Ctrl+V; clipboard code shared with FilePicker.
- Profit & Loss: with a month chosen, the month table under the chart and the Excel show only that month; the chart still shows the whole year.

## Profit & Loss product filter (2026-11-02)

- Product picker (All products or one) next to year, month and branch; every card, the month chart and table, the products table, branches and the Excel follow it.

## GDN report and ledger: pages, newest first, Excel links (2026-10-28)

- GDN report: newest booking day first (Sr. keeps its number), 25 orders a page with an always-visible pager (print shows every order), smaller text, amounts without "Rs", first four columns left and the rest centred.
- GDN Excel (new button): rows as on screen plus "Booked on", "Order of that day" (x of n) and "Other orders of that day (Sr.)" so orders of one booking day can be matched, GDN number, type, status today and days since booking.
- Appointment Payments ledger: the pager now always shows (also with one page).

## Appointment Payments ledger: newest first, pages, plain numbers (2026-10-28)

- Newest entry on top (Sr. keeps its number, so the latest has the highest), 25 entries a page (print still prints every entry).
- Amounts without "Rs", table text smaller, every column centred except the first four.
- Excel: rows newest first with two linking columns, "Entry of appointment" (like 2 of 2) and "Other entries (Sr.)", so the advance and the balance of one appointment can be matched by APP# and Sr.

## Appointment Payments report as a ledger (2026-10-27)

- Day or Month, branch filter; every booking, advance, balance and refund is its own row with Sr., the appointment chip coloured by appointment number (all rows of one appointment share the colour), entry badge, amount (refunds in red), method and account, fee, paid so far, remaining and the status after the entry ("Cleared with this payment" on the one that completes the fee). Tabs: All, Booked, Advance, Balance, Refunds. Excel and print. Branch staff keep the old appointment payments table.

## Appointment refunds and Appointment Payments report (2026-10-27)

- Appointment detail: a Refunds section on cancelled appointments (Super Admin can Refund and remove a refund; others see the list). RefundSheet takes method, amount (capped at what is still held), account, date and note.
- /appointment-payments-report (Super Admin, Insights menu): Day view (date with prev/next, KPIs, tabs All / Advance today / Balance today / Refunds / Still due, Sr., booking-day colours, totals, Excel, print) and Month view (one line per day, click opens that day, totals, Excel, print). Branch filter: all branches or one.

## GDN report layout (2026-10-26)

- Filters (Online/Office/All for the Super Admin, product, branch, date, Print) sit in one row under the description instead of beside it.
- When the Super Admin has Leading Pharma (dispatch) chosen in the header, the branch picker is hidden and the report is that branch.
- The read-only branch and date line is gone (it shows only the product filter badge when one is picked).
- Table: Sr. column first; every row shows an Online or Office badge.

## GDN report: Online / Office / All buttons (2026-10-26)

- The sales type is a button group (Online, Office, All) next to the branch and date line, for the Super Admin; on Leading Pharma Office and All include the office sales of every branch.

## Sale products: Sr. and posSoft export (2026-10-26)

- Follow-up: the header Excel button is gone on every report; the table Export is the one download (server posSoft sheet for sale-products, the visible table elsewhere). Invoice values show in small text.
- The screen table keeps its layout and gains Sr.; both Excel and Export download the posSoft layout (`exportQuery: { layout: "products" }` in reports-config, `onExport` on DataTable).

## Profit & Loss page, unit cost required (2026-10-26)

- Follow-up 2: Billed card removed; products table and Excel keep only Sale price / unit and Cost / unit (List price and Last cost removed).
- Follow-up: loss months show the Profit bar in red; legend order Revenue, Cost, Profit; no Margin column or margin on the Profit card (and none in Excel); print is A4 landscape with smaller table text so every product column fits, and hides the cards and the estimated-cost warning.
- /profit-loss (Super Admin, Insights menu): year, month (or whole year) and branch filters; KPIs (revenue, cost of goods, profit with margin, billed, not received yet); month chart and table; products table with list price, last cost, avg sale price, avg cost, profit, margin and a warning mark when the cost was estimated; branch table; Excel and print.
- Stock In forms (single and multi line) and GRN edit added lines require the unit cost.

## Dashboard order and branch revenue bars (2026-10-26)

- Order: KPIs, revenue chart and split, then the insight cards (Top products, Low stock on branches, Pending deliveries), then Revenue by branch and Branch comparison. With two cards (Super Admin) they share the full width; with three they sit three across on wide screens.
- Revenue by branch shows Sales and Appointments as two side-by-side bars per branch instead of one stacked bar.

## Super Admin dashboard: top products and pending deliveries (2026-10-26)

- Top products card has a Day / Month / Year switch (default Month) and loads from /branch/dashboard/top-products, for branch staff and the Super Admin.
- The Super Admin dashboard (all branches) now shows Top products and Pending deliveries; Low stock stays on branch dashboards only.

## Security headers, idempotency keys, package fixes (2026-10-24)

- `vercel.json` headers: CSP (self, Supabase for images/voice/realtime, backend), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (camera and mic self), HSTS. The built login page loads with no CSP violation.
- `useIdempotencyKey` (`src/lib/api/idempotency.ts`): POS sale, appointment booking (and its payments on edit), sale payment, appointment payment and return send `Idempotency-Key`; the key stays for retries and is renewed after success.
- `npm audit fix`: dompurify 3.4.17, zod 4.6.7; `npm audit --omit=dev`: 0.

## Return refund from item value, POS payment amount empty (2026-10-24)

- Return form: Unit value column; the refund amount fills itself with the value of the returned items, capped at what can still be refunded, until the user types their own amount.
- POS: Add payment starts with an empty amount.

## Overall discount approval in POS (2026-10-24)

- POS: an overall discount above 0 shows "Ask for approval" under the Discount field (sends the sub amount and percent). The sale is refused in the form until the Super Admin approves; on edit only a bigger discount asks again. The Super Admin is never asked.
- Discount requests page shows overall requests as "Overall discount on the sale", Qty "Whole sale", Price = sale amount.

## GDN report: online / office / all (2026-10-23)

- Super Admin picks Online orders (default), Office sales or Online + office on the GDN report (`?type=`). Office rows show an Office badge and "Handed over" with their GDN number; the Dispatched KPI counts counter sales apart. The Dispatch Department still sees only online orders.
- Office sales now have a GDN number, so their sale page shows Print GDN.

## File picker card, blood chart 0-350 (2026-10-23)

- `FilePicker` is one card: drop zone with "Choose files" and "Paste image" buttons, files shown as thumbnails with size in KB/MB and a remove button. Root has `min-w-0` so long names no longer push it out of a grid column.
- Payment screenshots moved to their own full-width row under the sender fields.
- Blood work chart is taller (30rem); Y axis runs 0-350 in steps of 50 and grows only when a shown value is higher.

## Lab delete request, pasted screenshots, blood chart ticks (2026-10-23)

- Stock In: the Lab Officer gets Delete on GRN rows. A pending GRN deletes at once; a confirmed one sends a delete request to the Super Admin (approved from GRN edit requests).
- `FilePicker` takes pasted images: Ctrl+V anywhere while it is shown, or the "Paste copied image" button (Clipboard API). Pasted files are named `pasted-<time>-<n>.png`; type, size and count limits still apply. Used for sale payment screenshots.
- Blood work chart: Y axis ticks every 50, from 0 up to the highest value rounded up to 50.

## Plain numbers in stock edit, password eye (2026-10-23)

- The stock entry edit shows qty and unit cost as plain numbers (5, 6000, 5.5) instead of the API's 5.000 / 6000.00.
- Every `TextField` with `type="password"` (change password's three boxes and others) has an eye button to show or hide the text.

## Passwords for store staff, editable reset (2026-10-23)

- The profile page (profile and change password) was closed to the Lab Officer and the Warehouse Keeper: its route asked for dashboard, branches or delivery report rights. It now also opens with stock or inventory report rights.
- Reset password: the Super Admin sees the temporary password in an editable box (keep it, regenerate or type their own; at least 8 characters, no spaces at the ends). Other admins keep the generated one.

## GRN edit (2026-10-23)

- Store receipts: "Edit GRN" for the Lab Officer and the Super Admin opens a sheet to change qty, batch, mfg date, expiry and cost of each line, remove lines (undo before saving) and add products with or without new labels, plus a note. Pending GRNs and Super Admin edits save at once; a Lab Officer edit of a confirmed GRN is "Send for approval" and the GRN shows "Edit waiting for the Super Admin".
- Lab Officer: no "Edit GRN". On the Stock In list each GRN row has the plain "Edit" (and row click). She can change qty, batch, mfg date, expiry and unit cost; product, date, supplier and note stay locked. A pending GRN saves at once; a confirmed one is "Send for approval" through the GRN edit request. "Edit GRN" on Store receipts is for the Super Admin only; the Lab Officer still sees the Edit requests tab and the waiting badge.
- New "Edit requests" tab lists each edit as Change / Add / Remove lines with before → after; the Super Admin approves or rejects with a note.

## GDN report: product filter, dispatch and Super Admin only (2026-10-22)

- Product filter (in the URL as `product`): the table, the booking-day strip, the tabs and the four cards count only orders with that product; the footer adds the units of it. "Dispatched today" is always the orders whose GDN date is the chosen day.
- GDN Report shows in the menu only in a Dispatch Department, for dispatchers and for the Super Admin (`dispatchOrSuperAdmin`); it left the Reports list.

## GDN report simplified (2026-10-22)

- One table instead of four. Every booking day has a fixed colour (`--booked-1`…`--booked-8`, picked from the date, so 20 Oct is always the same colour on every day's report). Each row carries its booking-day colour on the left and a booked chip, so an old order dispatched today shows the colour of the day it was booked.
- Print: A4 landscape, only a one-line letterhead (logo, branch, date, the day's counts), the full-width table with every column and the signature lines. The page title, cards and booking-day strip stay on screen only; booking-day colours print; the order count prints once at the end.
- Four KPI cards: waiting from earlier days, booked today, dispatched today (earlier vs today), still waiting tonight (with cancelled). An "Orders by booking day" strip shows each day's colour with sent / waiting / cancelled; clicking one filters the table. Tabs: All, Dispatched today, Still waiting, Cancelled.

## GDN report branch for the Super Admin (2026-10-22)

- The GDN report follows the branch in the switcher, so a Super Admin on another branch (e.g. Super Admin Stock) saw it empty while the Delivery Report shows every branch. The page now has its own branch picker for the Super Admin, opening on the Dispatch Department (Leading Pharma). An empty day says which branch it is and points to the dispatch branch.

## No DOB on patient forms, Leading Pharma menu (2026-10-22)

- The patient form (Patients, new patient in Book appointment and in POS, and edit) no longer has Date of birth. The profile still shows it when the patient set it in the app.
- The Insights group (Reports) is hidden in a Dispatch Department such as Leading Pharma and for dispatchers. GDN Report is now in the dispatcher menu (it was missing from `DISPATCHER_KEYS`), and the dispatch dashboard has a "Today's GDN report" tile.

## Stock request approval capped (2026-10-22)

- In the stock request sheet the Super Admin cannot approve more than asked: the box turns red with "At most N" and Approve stays off until fixed.

## GDN day-end report (2026-10-22)

- New page `/gdn-report` (menu Sales → GDN Report, and Reports): pick a day (previous / next / today). Five flow cards: pending from earlier days + new orders → dispatched today (earlier vs today) → cancelled → carried to the next day, with the sum written out. Tables for dispatched-from-earlier, dispatched-from-today, still pending (tagged earlier/new, days waiting in red from 2 days) and cancelled. Prints as a day-end report with signature lines.

## Medical history topics trimmed (2026-10-21)

- "What are the top 3 things…" and "Anything else…" are gone from the consultation Medical history tab and from the copy link form. They stay on the follow up form.

## Blood work chart as posSoft (2026-10-20)

- The blood work chart follows the posSoft Chart.js chart: the Chart.js curve (tension 0.4, `src/lib/chartjs-curve.ts`), solid 2px lines in the posSoft colours (`--blood-1`…`--blood-9`, lighter in dark mode), hollow points, Y from 0, legend on top. Clicking a test in the legend shows only that test; clicking it again shows all. The test dropdown is gone.

## MRS tab off and imaging year (2026-10-20)

- The MRS scale tab in the consultation is commented out, as posSoft has it off. The additional symptoms visit history no longer shows the MRS column. Nothing else changes: additional symptoms never depended on the MRS.
- Imaging results (pelvic scan, DEXA, mammogram, breast ultrasound) take a year instead of a full date. Older scans with a date show its year.

## Patient link form and history as posSoft (2026-10-20)

- Copy link form now follows the posSoft link: Basic information, About this visit (major complaint, current medication, top 3 things, anything else), Have you ever been diagnosed with (no family history), and the 13 Other symptoms you are experiencing. The patient's past history is no longer shown on the link.
- Consultation medical history and follow up show "top 3 things"; medical history also shows "anything else". Additional symptoms gain Lack of tolerance / Rage, Skin issues, Weight loss and Belly fat.
- Patient history: every additional symptom is a column with its severity (✓ when ticked without a rating). Picking a patient filters the same table to that patient, with the timeline and MRS trend below.
- Patient history columns now match posSoft `viewPatientsHistoryModel.php`: Sr No., name/phone, age, city, country, date, BMI, menopause status, age at menopause, the four MRS scores, the four treatments and the 84 posSoft symptoms. The 4 symptoms posSoft lacks come last. Removed: MRS items, FSH, estradiol, total testosterone, doctor, still on treatment, appointment, status. posSoft PatID is left out, as patients have no number.
- Link "Have you ever been diagnosed with?" has the two menopause questions, the conditions checklist (STD hidden, as on the posSoft link) and "Any other". Symptom cells in patient history show 0 when not ticked, as in posSoft. The file pickers show an upload icon on the right.

## Book appointment payments (2026-10-19)

- The Payments section with Add payment stays on booking. The read-only Fee / Received / Remaining box now shows only when editing an appointment.

## Frontend API audit (2026-10-19)

- Combobox server search waits 300 ms after typing (was one request per key, 8+ pickers).
- Staff and doctor-chat realtime refresh only on a reconnect, not on the first connect (badges were fetched up to three times on load).
- Opening a chat refreshes the unread list and badges after the thread loads (the thread marks it read), not in parallel.
- Home dashboard polling pauses while the window is unfocused; focus refetches.
- Query retries wait 400 ms, then 800 ms (were immediate). Mutations still never retry.
- Ctrl+S in consultation forms does nothing while a save is running.
- Mobile app: chat realtime refreshes only on reconnect, not on first connect.
- Sidebar badges refetch on focus only while staff realtime is not connected (`redux/features/layout/live.ts`).
- Mobile app: a new message for the chat that is open refreshes only that thread; the list and unread follow from markChatsSeen (was fetched twice). refetchOnReconnect now works: a request that cannot reach the server marks the app offline and the next one that does fires RTK onOnline (`src/redux/api/network.ts`, no native module).

## Patient history report and push-only alerts (2026-10-19)

- Patient history list shows the posSoft report columns (MRS items and scores, blood results, treatments) and exports them.
- When web push is on, the in-page toasts stop and the service worker shows every alert, focused tab or not.

## Visits start from the last visit, field history (2026-10-19)

- A tab not saved yet in this visit opens filled from the last earlier visit (banner shows which); clinical remarks start empty. Weight/height/BMI and Major complaint have a History button listing every earlier visit.
- Family history is a condition x family member table; close family asks who.

## Family history per relative, Newson symptom order (2026-10-19)

- Medical history: topics heading and first question removed; family history picks family members, each with its own green-linked card of conditions (close family asks who it is). Older visits open with their relatives and conditions filled in.
- Clinical remarks tab shows only the clinical form; the Follow up form tab is hidden.
- Additional symptoms follow the Newson Health Symptom Questionnaire: full group headings and its order.

## Medical history form and records split (2026-10-19)

- Medical history: first topics question and the five medication yes/no questions removed; labels bold; condition group titles bold with a None option per group (None clears the group, any condition clears None); surgeries take a year only.
- Additional symptoms cards use columns so short groups leave no gap.
- Blood work no longer shows the AI report summary.
- Medical and imaging records are listed in two separate groups; only lab / medical reports can feed the blood work reader.

## Plan of treatment editor and clinical layout (2026-10-19)

- Prescription Plan of treatment uses the rich text editor (taller), with the follow-up date inside it; print, public pages and the app PDF show plan and follow-up together.
- Clinical remarks: Remarks is the first field.
- Blood work table values are centred; the chart lines use a natural curve.
- Additional symptoms cards take their own height. The symptom list was trimmed in clinical-fields.ts; the backend still accepts the removed keys so older visits save.

## Chat replies and imaging records (2026-10-19)

- Patient Messages: Reply on hover (or double-click a bubble) quotes the message; quoted replies show in the thread. Voice notes send their recorded length.
- Imaging records cannot be ticked for the AI blood-work reader; only lab / medical reports feed the results.

## Online sales, GDN, appointment payments on edit, symptoms (2026-10-19)

- Branch form: Online sales switch. POS shows Online sale only where the branch allows it.
- Return form offers no Damaged / Expired reason.
- Appointment edit lists the payments with Edit and can add new payments (bank or cash) for the remaining fee.
- Additional symptoms follow the symptom sheet groups.
- GDN print (`/print/gdn/:id`), Print GDN on the sale page and in Deliveries; the GDN number shows under the order.

## Edit stock request and app password status (2026-10-18)

- Stock request sheet: the branch has Edit on its pending requests; it opens the request form filled in and saves the corrected list.
- Patient Mobile app panel shows whether the patient made an app password and when.

## Doctor voice notes and patient weight/height (2026-10-18)

- Patient Messages: mic button records a voice note in the browser (M4A when the browser supports it, otherwise WebM), up to 5 minutes, with discard and send.
- Patient profile shows weight and height entered from the app.

## Web Push (2026-10-18)

- `public/sw.js` shows the system notification when no dashboard tab is focused, and opens the right page on click.
- `src/lib/web-push.ts` registers the worker and the browser subscription; `StaffNotifications` saves it after the person allows notifications. Logout drops the browser subscription.
- In-page toasts stay for the open tab; the old in-page Notification fallback runs only when the server has no push keys.

## Desktop notifications (2026-10-18)

- `components/layout/staff-notifications.tsx` (mounted once in AppShell) listens to the staff realtime channel, refreshes the sidebar badges and the request lists on each ping, and when a badge the user can see goes up it shows a toast and, if the tab is in the background and permission is granted, a desktop notification ("<menu label>: N waiting"); clicking opens that page. A one-time toast asks to turn desktop alerts on.
- Polling removed for sidebar badges, discount requests, stock request/write-off counts and patient requests (the ping refreshes them). Doctor chat realtime now runs once here instead of inside the sidebar.

## API layer moved to Redux Toolkit + RTK Query (2026-10-18)

- New root folder `dashboard/redux/`: `store.ts`, `hooks.ts`, `index.ts`, `api/baseApi.ts` (one `createApi`, `fromApi` for queries with the old retry rule, `toApi` for mutations), `api/apiConfig.ts`, `api/tagTypes.ts` (tags = the old React Query root keys), `api/crud.ts` (RTK version of the CRUD factory) and `features/<feature>/{index,types}.ts` for every API area. Alias `@redux/*`.
- Every backend call goes through these modules; screens use the generated hooks. Same defaults as before: 30 s fresh, 5 min cache, 2 retries on 5xx, no focus refetch except where the old code had it.
- The transport (`src/lib/api/client.ts`: tokens, refresh, Super Admin branch) is unchanged. Auth: me via `useMe`, login via `requestLogin` + `seedMe`, logout `clearApiCache`, branch switch `clearApiCacheKeepingMe`.
- Non-API labels and helpers that lived in old `api.ts` files are in `src/features/<feature>/constants.ts`. Old `api.ts` files, `lib/api/crud.ts`, `sidebar-badges.ts` and `@tanstack/react-query` are removed.

## Educational Resources page (2026-10-16)

- Super Admin menu: **Educational Resources** (`/educational-resources`). One card per resource: add PDFs or photos (up to 5 at a time, 10 MB each), open or remove them. Patients open these files in the app when their doctor marks the resource Yes.

## Remarks label and this visit in history (2026-10-16)

- Clinical remarks field is labelled Remarks. Patient history shows this visit too (This visit badge) and refreshes after the remarks are saved.

## Rich text plan, history, booking, chat header (2026-10-16)

- New `components/shared/rich-text.tsx`: Tiptap editor (bold, italic, underline, strike, bullet and numbered lists, undo/redo) and `RichTextView` that sanitises with DOMPurify and shows old plain text as paragraphs.
- Clinical remarks Plan uses the editor (field kind `richtext`). The consultation Patient history shows each earlier visit's formatted plan instead of the booking issues.
- Book appointment: the Issues field is removed (old issues still show on the detail page and print when present).
- Patient Messages: the conversation header opens the patient's profile on the Medical records tab.

## Patient Messages realtime (2026-10-15)

- Doctors subscribe to their Supabase Realtime channel (`features/chat/realtime.ts`, mounted in the sidebar). A ping refreshes conversations, the open thread and the sidebar badge. No polling at all: data loads when the page opens, on window focus and on each ping.

## View Sales refund, request limit, no sale city (2026-10-15)

- View Sales amounts: Actual amount, Discount, Remaining, Refund, Net amount (after discounts and refunds), with totals.
- Stock request form marks a qty above the Super Admin stock in red and will not send it.
- Add sale: the Sale city input is gone; the city still comes from the customer.

## Report, patients, steps and branch fixes (2026-10-15)

- Inventory report: Booked column removed; the **Booked orders (not dispatched)** filter lists only products with booked orders and then shows the Booked column with matching totals.
- Patients: BHRT column and filter removed; **Entered by** column (name, role, branch).
- Trace Steps: create steps are named by what was made (Request made, Stock packed for sending, ...), Received and Received by the branch are one step, and the same step by the same person within 5 minutes shows once.
- Bank & cash accounts: only the Super Admin adds, edits or deletes any account.
- Super Admin opening a sale from another branch no longer switches the header branch: a per-tab view branch (sessionStorage `dsm.viewBranch`) is used only on `/sales/:id` and `/sales/:id/edit`, cleared on any other page or when the header branch changes.

## Bill preview, patient picker, shared banks (2026-10-15)

- Save sale & print bill opens a Bill preview dialog with Download PDF (html-to-image + jspdf, loaded on demand) and Print; Close goes to Sales.
- Patient pickers (appointment, POS, prescription) show about 6 rows and scroll inside (`listClassName` on Combobox).
- Bank & cash accounts: bank accounts carry a Shared badge; only the Super Admin can add, edit or delete them. Others add cash accounts only.

## Warehouse and branch stock fixes (2026-10-15)

- Send stock for a request: the product list shows only the approved products, and saving stops when a qty is above the approved qty.
- Warehouse Keeper and Super Admin see Incoming Stock as **Outgoing Stock**.
- Received transfers have **Print receipt** (`/print/transfer-receipt?transfer=`): Stock Receiving Receipt for the branch admin.
- Discount Requests show the **Customer** column; POS sends the chosen or new customer with the request.
- Labels → By batch: the chips (labels, In stock, In branches, Sold, Other) are clickable. A chip opens the batch and lists only those labels; click it again or Show all for every label. Backend items list takes `group=in_stock|in_branches|sold|other`.
- Trace pages (request, transfer numbers) open for stock / inventory report viewers, so the Warehouse Keeper no longer sees No access.

## Patient Messages: voice notes (2026-10-14)

Voice messages from patients show a "Voice message" button in the thread; clicking it loads a signed link and plays it in an audio player.

## Sales table compact amounts (2026-10-14)

View Sales table shows amounts without "Rs" (new `formatAmount` in lib/format) and uses extra-small text through the new `dense` prop on DataTable. Branch total cards above the table still show "Rs".

## Patients edited in the app (2026-10-14)

- Patients table: "Edited in app" column with the date the patient last changed their details in the mobile app.

## Patient Messages for doctors (2026-10-14)

- "Patient Messages" (Patients & Care, doctors only, red badge for unread): patient list with search and unread counts, WhatsApp-style thread (refreshes every 5 s, earlier messages on demand), reply with text and a PDF or photo; Enter sends.

## Catalog, inventory report and sales table (2026-10-14)

- Catalog menu (Categories, Products, Bundles, Supply chain) and its routes are Super Admin only (routes need the create permission).
- Inventory report: "Booked (not dispatched)" and "Total" columns; the branch sheet shows booked per branch and the total. Warehouse Keeper and Lab Officer see the report in their menu.
- View Sales: Actual amount → Discount (item + sale, shown with a minus) → Sub-amount (after discount); Remaining now comes before Payment.

## Patient app: login codes (2026-10-14)

- Patient profile "Mobile app" panel: "Create login code" / "New login code"; the dialog tells staff the patient logs in with the phone number and this code.

## Dispatcher menu and stock out report (2026-10-13)

- "Send stock" on an approved request shows for the Warehouse Keeper only; the Super Admin approves.
- Staff form: Dispatcher is offered only for the Dispatch Department.

- Dispatcher sidebar: Dashboard, Deliveries, Delivery report, Returns, Write-offs, Stock, Labels only. Incoming stock can be received by the branch admin only. The write-off report button stays for the dispatcher.
- New "Stock Out Report" page (Inventory, warehouse view; also in the Warehouse Keeper menu): transfers with date, destination, request, products, quantity, labels scanned, sent by and received; tabs for on the way / received, date range and branch filters, export, and a sheet with each item and its labels.

## Patient app: access codes and requests (2026-10-13)

- Patient profile: "Mobile app" panel under Details shows whether the patient uses the app, creates a 6-digit activation code (shown once, also used to reset a forgotten password) and turns access off.
- "Patient Requests" page (Patients & Care, `patients.view`) with Open / Resolved / Closed / All tabs and a sheet to change status and reply; red sidebar badge for open requests.
- Medical records uploaded from the app show a "From patient app" badge.

## Read saved reports with AI (2026-10-13)

- Medical and imaging records files (PDF and photos) have checkboxes on the patient profile and the consultation Records tab; up to 5. With files ticked, the Blood work button reads "Read N selected (AI)" and reads them straight away; with none ticked it opens the device picker as before.
- Reports from the device stay with the AI summary, not under Medical records. File names on a summary row open the file (saved records and new uploads); older summaries show the name only.

## Expiry alerts by batch (2026-10-13)

- One row per product batch (same product, batch and expiry): total quantity across all places, the place name or "N places". The side sheet lists every place holding that batch, then the other expiring batches of the product.

## Report upload sizes (2026-10-13)

- Before upload, photos larger than 0.8 MB or 2000 px are redrawn as JPG (longest side 2000 px, quality 0.85); HEIC is converted where the browser can decode it (Safari/iPhone), else sent as HEIC. PDFs are sent as they are.
- Up to 5 files and 4.3 MB in total (under the Vercel 4.5 MB limit); a clear message names each file and its size when the total is too big. "No patient results were found on this document" when a document holds no results.

## MRS and additional symptoms linked (2026-10-12)

- Remarks 2.0 (consultation): MRS scale and Additional symptoms share one "Visit history" panel (per visit: MRS total, %, severity, and that visit's symptoms with severity); the current visit is highlighted. Saving the MRS opens the additional symptoms; that tab names the MRS date it belongs to. The MRS chart skips visits without an MRS.
- The section list stays below the patient header whatever its height (measured), so its first items (Basic information … MRS scale) are no longer hidden under it.

## Table and filter polish (2026-10-12)

- DataTable header in three rows: search with Reset on the left and Export / Columns on the right; a quick status row (quickFilters); then the filters. Headers and cells share the same padding (first and last columns a little wider), totals row too.
- Sales: status filters are one segmented control (All, Completed, Pending, Payment pending, Awaiting approval, Awaiting dispatch); invoice links to the trace, branch with its code, type as a badge, dates on one line, "dispatched" wording.
- Employees: role shown as a colored badge.
- Reports (Patient History and others): short values stay on one line, two-line values show the name over a muted second line, long text wraps at a readable width.
- Checkbox: clearer border, and a dash when part of a list is picked (delivery report select-all).

## GRN print, discount badge, several reports (2026-10-12)

- Goods Received Note print (/print/store-receipt?grn=): GRN details, entered vs received vs short per line, notes, signatures (Lab Officer, Warehouse Keeper, authorized). Opens after the keeper confirms; Print GRN on every receipt.
- Discount Requests shows in the Super Admin sidebar (with its count) in the Super Admin stock view too.
- Read report (AI) takes up to 5 files at once; values are saved per report date; one summary with a Documents section (Doc 1, Doc 2… with date and what each holds).

## Lab Officer and store receipts (2026-10-12)

- New role Lab Officer (Super Admin stock): menu Stock In, Store Receipts, Labels; no sales. Home shows entries waiting for the keeper.
- Store Receipts page: GRNs waiting / confirmed with entered vs received; the Warehouse Keeper counts and confirms (received qty per line, reason, missing labels by scan). Stock In list shows the GRN and Waiting / Confirmed / Received N.
- Select fields no longer push the option hint into the closed field (the Branch field overflow).

## Lab report summaries (2026-10-12)

- Blood work panel: under the table, "Lab report summaries" lists every report read with AI (newest open): details, abnormal findings table with High/Low, normal findings, clinical summary, review points, items to check, and the disclaimer. Values found are saved; tests not on the report stay "—". A report with none of the 9 tests still gets its summary.

## Warehouse Keeper (2026-10-12)

- New role Warehouse Keeper (created by the Super Admin at Super Admin Stock). Menu limited to Stock Requests, Stock Out, Incoming Stock, Stock, Batches & Expiry and Labels; home shows requests to send and transfers not received.
- The keeper opens an approved request and uses Send stock; the form shows the target branch and caps scans at the approved quantities. The Super Admin only approves and sees every transfer (sent by, when, qty, received by).
- Staff form offers roles by branch: Super Admin stock → Warehouse Keeper; Dispatch Department → its four roles; branches → no Store Keeper.

## Trace page, seller return approval, stock out from requests (2026-10-12)

- Top bar search finds any number (or a DSM label) and opens /trace/:number: details, items, linked numbers (clickable) and every step with who and when; Open goes to the record page. Numbers in Stock Requests, Discount Requests, Write-offs, Incoming Stock and Stock Out link to the trace.
- Return detail: the selling branch admin approves or rejects what the dispatcher found; the dispatcher sends checks for approval.
- Stock Out page has no New button; it points to Stock Requests (Send stock).

## Online return approval (2026-10-12)

- Return detail: on an online return the check is sent for approval ("Send for approval"); the item shows what was found and waits; the Super Admin approves or rejects per item. Returns list has a step filter (To check / Waiting for Super Admin) and opens for the Super Admin across branches.

## Sidebar badges, returned orders (2026-10-12)

- Red count badges on Stock Requests, Incoming Stock, Write-offs, Discount Requests and Returns (dot when the sidebar is collapsed); refreshed every 30 s and after each action.
- Sale detail: no "Receive a return" on an order already marked returned (its return was created with the mark).

## Write-off approval, employees overview, dispatcher view (2026-10-12)

- Write-offs page: Report stock builds a list (scan labels or pick batches, qty, reason, note) and sends it for approval; the Super Admin approves or rejects each line with a note; status column and Waiting tab; home banner for the Super Admin. Batch write-off asks for approval for everyone but the Super Admin.
- Employees: the Super Admin sees every branch, newest first, with branch and added date, and a branch filter; New employee asks for the branch. Designation input removed. Roles offered follow the branch (Dispatch Department: Branch Admin, Store Keeper, Delivery Print, Dispatcher).
- Dispatcher and Dispatch Department: no Catalog, Manufacturing or Finance menus; home shows dispatch numbers (waiting, dispatched today and this month, returned, stock to receive, write-offs waiting).
- Stock Out from a request: scanning stops at the approved quantity.

## Stock requests, incoming stock, write-offs (2026-10-12)

- Stock Requests page: branches ask for Super Admin products; the Super Admin approves (less per line if needed) or rejects, then Send stock opens Stock Out filled with the approved lines.
- Incoming Stock page: transfers by number; the branch admin checks and receives with a date; only then it shows in Stock In and stock. Stock Out list shows the transfer number and On the way / Received.
- Write-offs page: number, product, batch, qty (minus), reason, labels, who. Super Admin sees every branch.
- Request numbers show on stock and discount requests (tables, POS line, dialogs). Super Admin home shows banners for waiting requests.
- POS Online: the catalog and its categories come from the server (Dispatch Department products and categories); an empty department shows nothing instead of branch products.
- Deliveries calendar: one "dispatched" count per day (no separate "sent").

## Discount approval, save customer, inventory report split (2026-10-12)

- POS: a line discount shows "Ask for approval"; the request goes to the Super Admin and the line shows waiting / approved / rejected (checks every 8 s). The sale saves only when every discount is approved.
- New Discount Requests page (sales menu): the Super Admin approves or rejects with a note; branches see and withdraw their own. Super Admin home shows a banner while requests wait.
- POS new customer: "Save customer" saves the patient right away and selects them.
- Categories: no image upload.
- Inventory report: rows show totals only; a row click opens the branch split (sent, sold, returned, now). Outgoing stock (stock out, sent, sold) shows and exports as a minus.

## Branch code, emails, labels, month calendar, verified dispatch, bank picker (2026-10-12)

- Branch form accepts codes like lhr-00001 (turned into LHR-00001).
- Shared `emailString` / `optionalEmail` / `isEmail` with the same strict rule as the backend; used by staff, branch admin, branch, company and doctor forms.
- Stock documents: "N scanned" opens a list of the labels; each one can be removed, and the qty follows. Clear all stays.
- Appointments calendar has Day, Week and Month. Month shows each day with up to 3 appointments; clicking a day or "+N more" opens that day.
- Dispatch dialog warns and blocks while a payment is not verified; Scan & print skips those orders and shows "Payment not verified".
- Payments: Online lists only bank accounts as "Bank · Account title" and shows the bank, title and account no once picked; Cash lists cash accounts. A single match is picked on its own.

## Clickable expiry alerts (2026-10-11)

- Each expiry alert row opens a side sheet: branch, branch type, batch, stock, expiry and status, plus every branch where the same product is expiring with totals.
- The branch shows on every row, and "Show more" expands the full list.

## Online catalog on Add Sale (2026-10-11)

- When a Dispatch Department exists and the sale type is Online, the POS catalog shows the department products and their free stock (no bundles). Barcode scans search the same catalog.
- Switching between Office and Online clears the cart, because the two use different stock.
- Without a Dispatch Department, Online works as before with the branch stock.

## Dispatch Department UI (2026-10-11)

- **Branches:** the New branch form has a Type (Branch / Dispatch Department), and the list shows the type.
- **Menu:**
  - Deliveries shows only inside the Dispatch Department once one exists. Without one, branches keep their Deliveries as before.
  - Inside the department, Add Sale, View Sales and Patients & Care are hidden.
- **Deliveries (department):** titled "Dispatch Department", with a "From branch" column (code + name). Scan & print works on the department's labels.
- **Branch sale pages:** no Dispatch action for orders the department ships, and the sale detail notes "The Dispatch Department ships this order from its own stock".
- **Transfers and reports:** stock out can target the Dispatch Department, and the inventory report branch filter includes it.
- **Roles:** new Dispatcher role label.
- **Code:** `useBranchKind`, `useInDispatch`, `useHasDispatch`.

## Read blood report with AI, appointment table trimmed (2026-10-10)

- **Blood work:**
  - A "Read report (AI)" button uploads a PDF or photo. The backend asks Gemini for the 9 tracked tests.
  - When the report has a date, the values are saved at once and the chart updates. Without a date, the add sheet opens prefilled.
  - Values with < or > are skipped.
- **Appointments table:** the Fee and Payment columns are removed. Received and Remaining stay.

## Appointment fee, advance and remaining; Patient History page is the posSoft report (2026-10-10)

- **Appointments:**
  - A new Fee field, defaulting to the doctor fee, with a live Fee / Received now / Remaining box in the booking form.
  - The table has Fee, Received, Remaining and a Payment badge (Paid / Advance / Unpaid).
- **Patient History (menu):** now shows the posSoft patient history report: one row per visit with the full columns, Patient and date filters, and Excel export. It replaces the old consultations list, and staff with consultation access can open it.

## posSoft patient history layout, Remarks 2.0 tabs, appointment time and visit badge (2026-10-10)

- **Patient history report:**
  - posSoft column order: Sr No., ID (PatID-n), Name / Phone (two lines), Age, City, Country, Date, BMI, menopause, each MRS answer and score, FSH / Estradiol / Total Testosterone, treatments, Still on treatment.
  - Empty numeric cells show 0.
  - Filters are Patient (searchable), dates and branch. The Columns button is hidden (`columnsMenu: false`).
- **Remarks 2.0:** the BHRT and Patient history tabs are removed, as posSoft has none.
- **Appointments table:** time shows From on top and "to" below. New / Follow up is a small coloured badge under the mode.
- **Data table:** new `columnsMenu` prop.

## Additional symptoms with severity, visit history, follow-up tab (2026-10-10)

- **Additional symptoms:**
  - The same 43 symptoms in 10 groups as posSoft, now as group cards.
  - Ticking a symptom opens a 0 None / 1 Mild / 2 Moderate / 3 Severe selector, stored in `severity`.
  - On a later visit each symptom shows "Last: n · level" from the patient's previous visit, and ticking it again starts from that level.
- **Basic information:** a "Patient history" panel below the form, as in posSoft:
  - Every earlier appointment as "APP#n : Date", with its issues and remark/plan.
  - "Previous prescription" and "New prescription" slip links, which open the print.
- **Follow up form:** unchanged. It only appears for follow-up appointments, as in posSoft.

## Blood work: same date replaces, single-date view (2026-10-09)

- Adding a result for a test and date that already exist replaces the value instead of adding a hidden duplicate. The list keeps the latest value per test and date.
- With only one test date, the chart area shows a note and the values as tiles instead of a vertical column of dots.

## Blood work editing and overall chart, Save & next, referral patient name, link prefill (2026-10-09)

- **Blood work:**
  - The chart is on top and shows every test with results by default (one line each, with a legend; tests 6–9 are dashed). A selector narrows it to one test.
  - Each date header has Edit (opens the sheet prefilled; clear a value to remove it, change the date to move the column) and Delete (removes the whole date).
  - The add/edit sheet is wider (lg).
- **Remarks 2.0:**
  - Each section's button is "Save & next" and opens the next tab after saving, as in posSoft.
  - Saving Clinical remarks with "Referred to specialist" goes straight to the new referral tab.
- **Referral:** new Patient name field, prefilled and updating the patient, as in posSoft.
- **Patient link:** Basic information is prefilled with the patient's name, age, city and country (`form.defaults`).

## Patient link: intake form, prescription slips, educational resources (2026-10-09)

- **Header:** the public link (/p/:token) has a posSoft-style header: logo, clinic name, a Name + APP# bar and a WhatsApp bar.
- **Downloads:**
  - "Prescription slip (date)" buttons open /p/:token/rx/:id, a printable slip (logo, patient, diagnosis, medicines by category, plan, follow up) that prints or saves as PDF.
  - Educational resources ticked Yes in Remarks 2.0 download from /resources (GLP diet plan PDF, general diet plan PDF, liver detox, skin care and hair care images), copied from posSoft "Diet Plan".
- **Intake form (links made from an appointment):**
  - Basic information (with BMI), "Have you ever been diagnosed with?" (medical history) and "Other symptoms you are experiencing", each with its own Save. They reuse the Remarks 2.0 field definitions.
  - "Upload medical records": medical records and imaging with notes.
  - Everything saves into that appointment's Remarks 2.0 and the patient's medical records, so staff with access see it there.
- **History:** the patient's history stays below the form.

## No return on undispatched orders, paid-extra label (2026-10-09)

- **Sale detail:** "Receive a return for this sale" is hidden for online orders that are awaiting dispatch or cancelled. Nothing left the stock, so there is nothing to return.
- **Return form:** when the server refuses a sale, its reason shows in place of the empty product table.
- **Sale totals:** a negative remaining (paid more than the total) shows as "Paid extra".

## Cancelled orders lock payments, BMI gauge (2026-10-09)

- **Cancelled orders:** Approve actions are hidden on them, because their payments can no longer be approved. The cancel dialog warns that a payment awaiting approval will never count, and says to approve and refund first if the money arrived.
- **Remarks 2.0, BMI:**
  - A full-width glass card with the BMI value (kg/m²) and a coloured category chip.
  - A 15–40 gauge with band colours (info, success, warning, destructive) and a marker, tick marks at 18.5 / 25 / 30 / 35, and a legend.

## Refund needs approval, Scan & print on deliveries, Remarks 2.0 numbers and BMI (2026-10-09)

- **Cancel order dialog:**
  - Refunds only the approved amount and warns about any payment still awaiting approval.
  - The server returns 422 "Approve the payments first" when the refund is more than the approved payments.
- **Deliveries toolbar:**
  - When the list has waiting orders, the button reads "Scan & print N". It opens a dialog to scan every DSM label: each label goes to the oldest waiting order that needs that product.
  - Complete orders (and unlabelled ones) are ready and can be unticked. "Dispatch & print" dispatches them on the chosen date and prints their slips two per A4 page.
  - With no waiting orders, the button prints the dispatched ones.
- **Remarks 2.0, Basic information:**
  - Age takes digits only. Weight takes a number with up to 2 decimals.
  - Height takes digits and adds the point after the first digit (54 → 5.4).
  - A live BMI readout with the posSoft bands (weight / (height ft × 0.3048)²). It is display only.

## View Sales: Pending filter (2026-10-09)

- New "Pending (payment or dispatch)" quick filter. It shows every sale that is not completed: a payment is missing or awaiting approval, or an online order is not dispatched yet. Cancelled and returned orders are left out.
- Completed and Pending cannot both be on.
- All = Completed + Pending (+ cancelled/returned).

## Remaining column, dispatch = delivered, calendar alert, print dispatched, delivery report selection (2026-10-09)

- **View Sales:**
  - New Remaining column, with a total.
  - A partly paid sale shows a "Remaining" badge instead of "Partial".
- **Deliveries:**
  - Dispatching an order also delivers it. There is no separate Delivered step: no "Delivered" or "Mark delivered" actions, and the timeline goes Ordered → Dispatched (→ Returned).
  - The "Delivered this month" card is removed.
- **Calendar:**
  - Each day with orders still waiting shows a red "N left" badge in the top-right corner.
  - Dispatched orders show as one green count, and returned orders in grey.
- **Deliveries table toolbar:** a Print button next to Export prints the slips of only the dispatched (scanned) orders in the list, through `saleIds`.
- **Delivery report:** a checkbox column with select-all in the header. Print prints the selected orders, or all of them when none is selected.
- **Data table:** the Excel export skips the `pick` column.

## Doctors table and form, appointments table, Super Admin appointment actions (2026-10-08)

- **Doctors table:** Sr#, Doctor, Phone, Email, Username, Added on and Status. Fee, Commission and Signature are removed.
- **New doctor form:**
  - No Display name, profile Email or Commission inputs. The display name comes from the first and last name, and the email from the login email. The commission defaults on the server.
  - New Gender selector. Editing a doctor still shows the display name, email and commission.
- **Appointment form:** the "Additional notes" field under Medical record is removed.
- **Appointments table:**
  - Appointment # (APP#n), Date (with the day name below) and a separate Time column.
  - The BHRT column is removed.
  - A new "Entered by" column shows who entered the appointment and when. The API list returns `createdByName`.
- **Super Admin on appointments:** only View and Add prescription. Prescriptions are added to the Super Admin's managed modules. Branch admins keep every action.

## Sale detail: one items table (2026-10-08)

- **One Items table:** the Items, Labelled pieces, Batches and Returns sections are merged into it.
- **Columns:** Product, Qty, Batch (with expiry, and qty when split), DSM labels (returned labels struck through), Returned (return no. × qty, linked), Price, Discount and Total.
- **Unchanged:** Payments stays its own table, because it lists money and not products.

## Super Admin pages keep their data after a hard refresh (2026-10-08)

- **Cause:** after a hard refresh, Super Admin requests went out before the branch list had loaded. The Main Warehouse was not known yet, so the overview pages (dashboard, view sales, delivery report) asked for the Main Warehouse alone, got nothing back, and cached that empty answer.
- **Fix:** for a Super Admin, the app shell shows its loader until the branch list has loaded. The first requests then use the right scope.

## Delivery report: office sales by hand-over date, clear date columns (2026-10-08)

- **Dispatch / hand-over date** now includes office sales on their sale day, since they are handed over at the counter. Choosing it no longer forces the sale type to online.
- **Table:** "Date" is now "Booked on". A new "Dispatched on" column shows "Handed over at the counter" for office sales, or "Not sent yet".

## Delivery report monthly and for every branch (2026-10-08)

- **Default dates:** the delivery report and its print default to the current month instead of today.
- **Super Admin:**
  - A Branch filter with "All branches", and a Branch column.
  - From the Main Warehouse with no branch filter, slips from every branch are shown.
  - Each slip's "From" is its own branch.
- **API:** `GET /branch/sales/delivery-slips` allows a Super Admin with no branchId (all branches). Slips carry `branch` and `dispatchedOn`.

## Stock history single table, Super Admin accounts, product dates, delivery report card (2026-10-08)

- **Stock history:** the separate Batches table is removed. The Movements table already shows the batch, Mfg and Expiry.
- **Super Admin:** can add, edit and delete Bank & Cash accounts for the selected branch.
- **Products:** new Created column, sortable.
- **Reports:**
  - The stock report shows each movement's batch. Manufactured is removed.
  - A "Print delivery report" card in Sales opens the delivery report, which prints two slips per A4 page.

## Product size units, no barcode field, Super Admin label counts, report alignment (2026-10-08)

- **Product form:**
  - The barcode scan field is removed. DSM labels are made at stock in.
  - Size has a unit picker: g, kg, mg, ml, l, pieces, tablets, capsules, sachets.
- **Labels (Super Admin):**
  - Batches count the pieces sent to branches: an "In branches" chip, and Sold includes branch sales.
  - Expanding a batch lists the sent pieces with "at <branch>".
- **Reports:**
  - Branch codes such as "001" stay as text and are not shown as numbers.
  - The By branch table aligns its headers with the values: numbers on the right, branch on the left.
  - Accounts balance has no Opening column.

## One accounts screen, sale report filters, delivery report by dispatch date (2026-10-08)

- **Finance:**
  - The Banks screen is removed. "Bank & Cash Accounts" (/account-sheets) adds a bank account by typing the bank name, with suggestions from the existing banks.
  - The table has a Bank column.
  - Editing can change the type, the bank and the date.
- **Sale products report:**
  - Shows only completed sales, one row per sale.
  - Columns, as in posSoft: products, total qty, total amount, discount, after discount, received, remaining, payment and account.
  - Filters: customer or phone, customer city, product, sale type, sale city, method, account, staff, and entry date from/to (plus the date range and the branch).
  - Report numbers show without ".00".
- **Delivery report:** a "Date by" choice (Booking date / Dispatch date). Dispatch date shows online orders by the day they were sent.
- **Deliveries:** the Sent-tab print uses `dateBy=dispatched`.

## Duplicate phone shows branch, print after full scan, Completed sales filter (2026-10-08)

- **Patient phone:**
  - The duplicate notice now names the branch where the patient was first added.
  - A number is matched on its last 9 digits, so "0300…" and "+92 300…" are the same patient.
- **Dispatch dialog:** the print icon shows only once every labelled piece of the order is scanned. It prints the whole order.
- **View Sales:** new "Completed" quick filter. It shows sales that are fully paid with approved payments and handed over: office sales, plus online orders that are dispatched or delivered.

## Slip shows scanned products, dispatched-only printing, two slips per page (2026-10-08)

- **Dispatch dialog print:**
  - The slip lists only the products scanned so far, with the scanned qty. Unlabelled products appear with their full qty.
  - The print icon stays disabled until something is scanned.
- **Deliveries page printing:**
  - "Print N slips" is on the "Sent [day]" tab. It prints the orders dispatched that day, through `delivery-slips?dispatchedOn=`.
  - The Booked and Awaiting tabs no longer print.
  - The row "Print slip" action is hidden while an order is still awaiting dispatch.
- **Print layout:**
  - Slips are paired two per A4 page, with `@page` margin 10mm and 128mm per slip.
  - The divider lines print through print-color-adjust: exact.
- **POS:** the Overall discount row shows only when there is an overall discount.
- **Returns:** new Products filter.
- **Deliveries:** the "Deliver to" column is one line ending in "...", and the full address shows on hover.

## Discount limit, one-row dispatch table, print all awaiting slips (2026-10-08)

- **POS discounts:** the product discount and the overall discount accept at most 99%. Typing a bigger number is blocked, so the totals cannot overflow.
- **Dispatch dialog:**
  - Wider than before.
  - The customer card (name, phone, city, address) is on top. The address is cut at 10 words with "...", and the full address shows on hover. The print icon is in the same card.
  - Each product is one table row with columns Qty, Scanned (x / n), DSM labels (removable chips) and a done tick.
- **Deliveries, All awaiting dispatch tab:** a "Print N slips" button prints a slip for every order still waiting, two per A4 page.
- **API:** `GET /branch/sales/delivery-slips?awaitingDispatch=true` returns only pending online orders from any day.

## Dispatch slip, logo delivery slips, whole-number money (2026-10-08)

- **Dispatch dialog:** after the first scan (or right away for unlabelled products), a Dispatch slip shows the customer name, phone, city and address, plus every product with its qty and scanned DSM labels. A print icon opens the slip in a new tab, so the scans stay in the dialog.
- **Delivery slips print:**
  - Redesigned like posSoft: the DSM logo, Order No, a "To," block (Name, Phone, City, Address), the numbered product list and a "From," block.
  - Two slips fit on one A4 page.
- **Bug fix:** the "Print slip" row action now finds the order by its invoice sequence. Before, it joined the branch code into the number and found nothing.
- **Money format:** amounts show without ".00", for example Rs 1,500. Real paisa still shows, for example Rs 1,500.5. Payment amount inputs are prefilled without ".00".

## Deliveries default tab, sale saves to list, ledger cards (2026-10-07)

- **Deliveries:** "All awaiting dispatch" is now the first tab and opens by default.
- **POS:** after a new sale is saved, the app goes to View Sales instead of the bill print page.
- **Stock history:** the Opening card is removed. Total in, Total out and Closing remain.
- **Branch inventory report:** the Purchased column is removed.
- **Sales list:** the Products column no longer crashes against an older API that does not send `products`.

## Product columns, report row click (2026-10-07)

- **Sales list:** new Products column. It lists each product × qty, and a bundle by its name. The API list returns `products`.
- **Returns list:** Products are listed one per line. The pieces of the same product are merged with their qty added up.
- **Inventory report:**
  - Clicking anywhere on a row opens that product's history.
  - Branch names in the per-branch lines drop a trailing "branch", so "Islamabad branch" shows as "Islamabad".

## No received/remaining in sales, clearer totals, branch returns (2026-10-07)

- **Sales list:** the Received and Remaining columns are gone, and so are their totals. The branch cards show only sales count, qty and total. The "Payment pending" chip no longer shows the amount due.
- **POS totals:**
  - Shown in order: Total qty, then (only when a product has a discount) Products before discount and Product discounts, then Sub amount, Overall discount (x%) and Total.
  - Received and Remaining are not shown.
- **Inventory report (Super Admin):**
  - New column: Returned in branches.
  - "Left in branches" is now called "Now in branches".
  - The description explains Sent − Sold + Returned.

## Payment approval, branch sales cards, POS payment and city (2026-10-07)

- **Sales list:**
  - The quick-filter checkboxes sit next to search: All sales, Payment pending, Awaiting approval and Awaiting dispatch.
  - The row menu has "Approve payment" for users with `salePayments.update`.
  - The Super Admin sees a card per branch with sales count, qty, total, received and due. Clicking a card filters to that branch.
- **Sale detail:**
  - The payments table has an Approval column: Approved with its time, or an Approve button.
  - "Approve all" appears when more than one payment is waiting.
- **Super Admin:** `salePayments` is in the modules the Super Admin can act on in any branch.
- **POS:**
  - A new sale cannot be saved without a payment.
  - The Auto discount toggle is gone; there is only the overall discount %.
  - Sale city follows the customer's city until the user types their own.

## Sales quick filters, mark as paid, Super Admin inventory report (2026-10-07)

- **Sales list:**
  - Quick filter checkboxes: All sales, Payment pending (`due=true`, shows the amount still due) and Awaiting dispatch (`deliveryStatus=pending`). The last two can be combined.
  - The row menu has "Mark as paid" when money is still due. It opens the payment sheet with the remaining amount filled in.
- **`DataTable`:** the menu column is titled "Actions".
- **Inventory report:**
  - For the Super Admin stock with no "Stock to" filter, the columns are Stock in, Sent to branches, Sold in branches, Left in branches and Super Admin stock.
  - Each of the branch columns lists the branches below its total.
  - The Super Admin view no longer has the Purchased column.

## Deliveries dashboard and online dispatch (2026-10-07)

- **Deliveries page (`/deliveries`, menu: Sales → Deliveries):**
  - Stat cards: awaiting dispatch (with the oldest order date), booked this month, dispatched this month, delivered this month.
  - A month calendar, Monday to Sunday. Each day shows the orders booked that day with dots per status, and how many orders were sent that day.
  - Three tabs: "Booked <day>", "Sent <day>" and "All awaiting dispatch".
  - The orders table shows customer, address, items (labelled items are marked), amount, payment and status. Its row actions are Dispatch, Delivered, Print slip, Mark returned and Cancel order.
- **`delivery-actions.tsx`:**
  - `DeliveryBadge`.
  - Dispatch dialog: dispatch date, label scanning per product (counts must match; unlabelled items go FEFO).
  - Cancel dialog with an optional refund.
  - `useOrderActions`, used by the sales list, sale detail and Deliveries.
- **Sales:**
  - The Delivery column shows the new statuses and the date sent.
  - The sale detail page has a Delivery timeline (Ordered, Dispatched, Delivered / Returned / Cancelled) and Dispatch / Cancel buttons.
- **POS:**
  - An online sale is booked without scanning. Labelled products can be picked from the catalog. Scanning a DSM label shows a message to scan at dispatch.
  - Available stock excludes booked stock.
  - The sale type is fixed once the sale is saved.
- **Stock page:** has Booked and Available columns.

## Label layout, label not found, return detail (2026-10-06)

- **Label 38×25 mm:** the product name sits on top, then the barcode. Below it, one line has the serial and `B: <batch>`, and the next line has `MFG mm/yyyy` and `EXP mm/yyyy`. Nothing is cut off any more.
- **Label not found:** a wrong or unknown serial shows a "Label not found" card with the number searched, a box to try another label, and an All labels button. It no longer shows the generic error.
- **Return detail:**
  - Stat cards at the top: items returned, inspected, back in stock, refunded.
  - Items sit in a table: product and label, qty, the batch it was sold from, and the outcome with when and why.
  - "Back in stock" is the main action. The other outcomes sit in an "Other" menu.
  - The side panels are "Customer and sale" (with a link to the sale) and "Refund".
  - The page has a Print button.

## Stock status, stock out columns, sales totals row, delivery table (2026-10-06)

- **Stock:** status shows Out of stock (red) at 0 or less, Low stock at or below the threshold, otherwise In stock.
- **Stock out list:** Batch, Mfg date, Expiry and Batch qty are separate columns. When an entry took several batches, they stack line by line.
- **`DataTable` `totalsRow`:** an optional total row that lines up under the columns.
  - The sales list uses it for the totals, instead of the separate card strip below the table.
  - Sales has new Sub amount, Discount and Remaining columns.
- **Delivery report:** on screen it is now a table: order no, date, type, customer, delivery address, products, total qty and a total row. Clicking a row opens the sale. The printed slips are unchanged.

## Reports, product trail, label search, print and line discounts (2026-10-06)

- **Inventory report:** the Opening, Manufactured and Adjusted columns are gone, as in posSoft. Closing is now called Total stock. Each product name opens its full trail (`/stock/:id?from&to`).
- **Finished goods:** has a new Stock summary table with Opening, Manufactured, Adjusted and Closing for the period.
- **Product trail (`/stock/:id`):** has a From / to column. Invoices and returns link to their pages. It also has batch Mfg and Expiry columns, and takes the date range from the URL.
- **Topbar label search:** "Find label" accepts `DSM-000060`, `dsm-60` or `60` and opens the label page. The super admin searches every branch.
- **Print:**
  - `PrintButton` (`window.print()`) is on the inventory report, material report, finished goods, stock, batches, batch detail, product trail and label pages.
  - When printing, the sidebar, topbar, page actions, table toolbars, pagination and row menus are hidden.
- **POS line discounts:**
  - Every cart line has a % discount field. The line shows the gross amount struck through and the net amount.
  - Totals show "Item discounts" when there are any.
  - The sale detail page and the bill show each line's discount.

## Stock batch details and payment screenshots (2026-10-06)

- **Stock out form:** each product row shows a batch table (batch, mfg, expiry, qty) with full dates. "Oct 26" read like a day of the month, so short dates are no longer used.
  - For a labelled product, Qty is read-only and counts the scanned labels.
  - Scanning the product barcode of a labelled product asks for its labels instead.
- **Stock in list:** has Batch, Mfg date, Expiry and Unit cost columns.
- **Stock out list:** has a Batches column showing the batches each entry took.
- **Edit stock in:** can change mfg date, expiry and unit cost. New dates apply to the whole batch.
- **POS and sale detail payments:** take up to 5 screenshots. Each screenshot opens and can be removed on its own.
- **Appointments and returns:** still keep one screenshot. `PaymentFields` has `maxProofs` for this.

## Patient link, login redirect and Excel export (2026-10-06)

- **Copy link** on an appointment asks the API for a signed token and copies `/p/{token}`.
  - The link is valid for 30 days.
  - `/p/:token` sits outside `RequireAuth`. It shows the patient's history on a page that works on a phone and can be printed. It fetches with plain `fetch`, so no session or branch is attached.
- **Login redirect:** `?redirect=` is followed only when the same user signs back in (`dsm.lastUser`). Any other user lands on the dashboard. This fixes "You don't have access" after a super admin logs out on an admin page and a branch admin logs in.
- **Export:**
  - Table **Export** downloads a real `.xlsx` file. It has a bold, frozen header row and sized columns.
  - Numbers stay numbers. Values with a leading zero, such as phone numbers, stay text.
  - Report **Excel** fetches the report CSV and converts it to `.xlsx`, with the report title as the sheet name.
  - The writer is `lib/xlsx.ts`. It adds no dependency.

## Appointment row menu matches posSoft (2026-10-06)

The row menu on `/appointments` now has the posSoft options, in posSoft order:

| Option           | What it does                                                                                   | Shown when the user can |
| ---------------- | ---------------------------------------------------------------------------------------------- | ----------------------- |
| Add prescription | Opens `/prescriptions/new?patientId=&doctorId=`. The builder fills in that patient and doctor. | `prescriptions.create`  |
| View             | Opens the appointment.                                                                         | always                  |
| Copy link        | Copies the patient history link (`/patient-history?patientId=`).                               | `consultations.view`    |
| Remarks 2.0      | Opens the consultation workspace.                                                              | `consultations.view`    |
| Remarks          | Opens a dialog with status, remark and screenshots. It uses `POST /appointments/{id}/status`.  | `appointments.update`   |
| BHRT             | Opens a sheet with the patient's BHRT history and status form.                                 | `consultations.view`    |
| Medical record   | Opens a sheet with the patient's medical and imaging records and an upload button.             | `consultations.view`    |
| Print            | Opens the printed appointment.                                                                 | always                  |
| Edit             | Edits the appointment.                                                                         | `appointments.update`   |
| Delete           | Deletes the appointment.                                                                       | `appointments.delete`   |

Complete and Cancel are kept as before.

In BHRT and Medical record, only users with `consultations.create` or `consultations.update` can add entries.

Saving a BHRT status now also refreshes the appointment list, so the BHRT column updates.

## D0

- Vite + React + TypeScript strict, Tailwind v4, shadcn/ui, ESLint, Prettier, and zod-validated env.
- The design system is global CSS variables in `src/index.css`, with light (default) and dark themes.
- The API client is generated from the backend OpenAPI spec. `authFetch` adds the Bearer token, refreshes on 401 and adds `?branchId=` for a super admin.
- Login uses backend `/auth/login`. `AuthProvider` holds me, permissions, `can()` and the branch selection.
- The layout has:
  - a collapsible sidebar built from permissions, following posSoft's menu groups;
  - a mobile sheet menu;
  - a top bar with the branch switcher, user menu, theme toggle, change password and logout.
- Guards: `RequireAuth` (redirects to /login), `RequirePermission` (no-access page) and `RequireBranch` (a super admin picks a branch for branch screens).
- Shared components: DataTable, FormSheet, form fields, ConfirmDialog, FileUpload, DateRangePicker, StatusBadge, MoneyInput, EmptyState, ErrorBoundary, skeletons and PrintLayout.
- Menu items for later phases show "Soon" and a coming-soon page.

## D1

- Branches: list, create and edit, activate and deactivate, and a detail page with the staff count and branch admins. Includes "Create branch admin" with a generated password shown once.
- Employees: list, create (only roles the actor may create), edit, reset password, activate/deactivate and delete.
- Company info (super admin), profile settings and change password.
- Super admin home: one card per branch, with KPI placeholders until D7.

## D2

- Categories, with an image.
- Products, with an image. The detail page shows stock from the ledger, the purchase entries (add, correct and remove) and recent movements.
- Bundles: product lines with qty and price. The total shown is a preview; the server calculates the real total.
- Supply chain: suppliers and dispatchers in tabs.
- Banks, and account sheets (cash or bank).

## D3

- Stock overview with a low-stock filter, and a per-product ledger page (`/stock/:productId`).
- Stock in and stock out share one screen:
  - create with several lines and attachments;
  - edit one entry, or delete it;
  - print a slip in the posSoft layout.
- Inventory report with a date range, category and product filters, and a totals row.
- Manufacturing:
  - material categories;
  - materials, with receipts and minimum / bare-minimum levels;
  - product recipes;
  - material out to the pharmacy lab;
  - production to finished product, prefilled from the lab batch;
  - finished goods and the material report.
- Menus follow the role permissions, so Store Keeper and Pharmacy see only their screens.

## D4

- Customers:
  - phone-first search;
  - create and edit, with a duplicate-phone warning and city suggestions;
  - a patient profile with tabs for Appointments, Sales (filled in D6), History, Prescriptions, Medical records and BHRT.
- Doctors: linked to a new or existing doctor login, with fee, commission, status and a signature upload.
- Appointments:
  - List with filters, and a day/week calendar per doctor.
  - Booking: patient search or inline create, the doctor's booked slots, time, mode, type, issues, medical record files and several payments.
  - Detail page: payments with proof screenshots, attachments, complete/cancel/reopen, and a printable slip.
  - A doctor sees "My Appointments" only.

## D5

- Consultation workspace (`/appointments/:id/consultation`):
  - Sections follow CLINICAL_FIELDS.md, each saved on its own (Save button or Ctrl+S).
  - A saved/unsaved indicator, and a warning before leaving unsaved changes.
  - A sticky patient header.
- Clinical records: medical records, blood work (entry, pivot table and trend chart), imaging results, BHRT log and MRS history chart.
- Prescriptions:
  - A builder driven by the catalog, with dose and instructions per item, notes, plan and follow-up date.
  - Prescription print and referral letter print.
- Patient history timeline page.

## Dashboard home

- Live data from `GET /branch/dashboard`, refreshed every minute:
  - KPIs: appointments, patients, revenue (with the change from last month) and low stock.
  - Charts: monthly revenue by year, and this month's revenue split.
  - Revenue by branch, for a super admin viewing all branches.
- A super admin on "All branches" sees the whole system. A branch user sees only their own branch.

## D6

- **Add Sale (POS, `/sales/new`):**
  - A product and bundle grid with search, category chips and a barcode scan box. It shows stock where the role may see it.
  - The cart has a qty stepper, and a customer search or inline new customer.
  - Sale type and city, plus discount (Auto, as in posSoft, or a percentage) and several payments with screenshots.
  - The totals are a labelled preview; the server prices the sale. Stock shortages from the API are listed and highlighted on their lines.
  - Saving opens the bill print.
- **Edit sale** (`/sales/:id/edit`) reuses the POS screen. Bundle quantities are rebuilt from the bundle definition.
- **View Sales:**
  - Filters: date, type, payment, delivery and staff. The totals footer covers every matching sale.
  - Online sales can be marked delivered or returned. Returned sends the goods to the returns section.
  - Front Desk and Team Manager can change only their own sales.
- **Sale detail:** items, payments (add, edit, delete, screenshots), the returns of this sale, and "receive a return" with the sale preselected.
- **Bill print** in the posSoft layout, under the company or branch header.
- **Delivery report:** filters by date, type and order number range, a preview, and print with two slips per A4 page.
- The patient profile Sales tab now lists the patient's sales.

## D7

- **General entries:**
  - Journal lines with live debit/credit balance validation.
  - Expense-created entries are read-only here.
- **Expenses:** entries with a receipt upload, plus categories, in tabs.
- **Reports hub (`/reports`):** all 10 B7 reports, driven by one config.
  - Each has date and per-report filters, a totals row, a by-branch breakdown (super admin on all branches) and summary tiles.
  - Server CSV download and a print view.
  - Each report is shown only to the roles the backend allows.
- Accounts Balance and Finance Report are in the Finance menu.
- **Dashboard:**
  - Branch view: top products, low-stock alerts and pending deliveries.
  - Super admin: a branch comparison table that opens a branch.
- **Not built:** the doctor schedule screen (D7 item 7). It needs the B8 mobile booking API, which does not exist yet.

**Verified:** typecheck, lint and build pass. Not yet checked in the browser: the new `ReturnsBarcodes` migration has to run on the database first.

## Returns and barcodes (2026-10-01)

- Returns (`/returns`):
  - Receive a return: pick the sale, enter the quantity per product (limited to what is still returnable), the reason, a note and an optional refund.
  - The detail page inspects each item: back in stock, damaged, or sent to the supplier. It also manages the refund, and a return can be deleted before any item is inspected.
- Barcodes:
  - A product has a barcode field (scan into it). Product search also matches barcodes.
  - Stock In / Stock Out have a scan box: a scan adds the product, and scanning it again adds 1 to its quantity.

## Backend gaps found

- Fixed 2026-10-01: `GET /branch/account-sheets/options` now also allows `appointmentPayments.create/update` and `sales.create/update`. Front Desk, Team Manager and Doctor can choose the receiving account for payments.

## Notes

- The backend has no logo upload endpoint for branches and company info, so the UI shows initials.
- Login goes through the backend API instead of `@supabase/ssr`, so Supabase keys stay out of the browser.
