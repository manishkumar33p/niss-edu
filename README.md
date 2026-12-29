# NISS Edu

School and college management system in pure React (no TypeScript, no UI library).

## Run
```
npm install
npm start
```
Vercel: import the repository. Build command `npm run build`, output folder `dist`.

## Folders
- `src/pages/<Page>/` one folder for each page, with its JSX and CSS
- `src/components/` shared parts: layout, table, forms, attendance register
- `src/utils/calc.js` all rules: attendance, fees, results, payroll
- `src/utils/docs.js` receipts, payslips, report cards, admit cards, certificates, ID cards
- `src/store/cloud.js`, `sdk.js`, `mapping.js` real logins and data on Firebase
- `firestore.rules` who may read and write what (already published on schoolcrm-856fa)
- `src/data/blank.js` starting settings of a new institute

## Real logins
- Super admin: code `NISS`, ID = the Firebase email of the Platform Admin, and its password. Create institutes here.
- Principal: the code you chose, the login ID and password you set in the form.
- Teacher: staff ID. Student: admission number. The principal sets passwords with the Login button.

Google allows about 100 new logins an hour from one connection. No Blaze plan is needed; the free plan has daily limits.

## Google Drive backup
`google-drive/Code.gs` runs in the Google account that owns the Firebase project (Apps Script, free). Every 2 hours it copies each institute that has changed into Drive, folder `NISS Edu Backup`, and shares each institute's folder with its backup Gmail (view only). The result shows in the Institutes list. It works without the Blaze plan.

## New session (every March or April)
Principal: Settings, New session. Students move up, unpaid fees go along, tuition can be raised by a percentage, and the old year is kept read-only.

## Customise (no code)
Principal: Customise. Own pages with their own boxes and permissions, extra boxes in the student, staff, admission and expense forms, extra fees, dropdown choices, and menu names. Stored in `main/config` (`custom`) and the `records` collection.

## Import and export
Every list page has Export Excel (.xlsx) and, where many entries are added at once, Import Excel. The import window gives the format file, checks each row and shows the problems before saving. Order for a new school: Settings, Import data. Code: `src/components/Import.jsx`, `src/utils/sheet.js`.

## Forgot password and staff check-in
Both need the current `firestore.rules` to be published. Password requests appear on the principal's dashboard; those of principals appear to the super admin. Staff check-in is switched on in Staff attendance, Check-ins, Check-in settings. Time comes from the server, distance is checked in the rules, photos are deleted after about two months. The photo is checked by a person, not by face recognition.
