# مصحف المعلّم · Cloudflare Free

For automatic deployments from GitHub, follow [the Cloudflare setup guide](../CLOUDFLARE.md).

## Alternative first deployment from a personal computer

1. Install Node.js 24 LTS on your computer. Extract the entire ZIP to a private folder. Keep that folder for future updates.
2. Run Start-Mushaf.cmd on Windows. On macOS or Linux, open Terminal in the extracted folder and run `sh Start-Mushaf.command`. Alternatively, from standalone run `npm ci` and then `npm run deploy`.
3. Sign in to Cloudflare in your own browser and approve Wrangler. Use a Workers Free account. If prompted for a workers.dev subdomain, choose an available name. No domain purchase, R2 subscription or plan upgrade is needed. If a paid plan is requested, stop. The launcher creates a new randomly named Worker and two D1 databases in the selected account. It does not change Render or the original site.
4. Save the generated owner code privately in your password manager and type SAVED. Do not send this code to the second teacher. Open the printed workers.dev URL and paste your owner code.
5. If you have existing students, transfer them BEFORE creating new ones or sharing access. Wait for all pending edits to sync on every device, then choose النسخ الاحتياطي والاستخدام → تنزيل نسخة الآن in the old site. On the new site choose إدارة المعلّمين → استيراد نسخة إلى مصحف فارغ, select the JSON and check the roster and markings. Only muallim-v1 backups up to 1.5 MB are supported in the browser. Keep the original backup. The two sites do not sync. Use the new one exclusively once verified.
6. Open إدارة المعلّمين, enter the second teacher’s name and choose إضافة معلّم وإنشاء رمز. Send the site URL and this separate code privately. The code appears once and can be used again to sign in. Anyone holding it can sign in until you rotate or revoke it. تغيير الرمز keeps the same teacher and invalidates existing sessions. إلغاء الوصول removes access on the next online request and retains historical markings. Offline views, pending edits on that device and any previously copied information cannot be remotely erased.

## Operations

The Quran assets are public. Student data and backup downloads require authorization. The second teacher can view active students, add and rename students, and edit their own marks. Owner access is required for archiving, restoring, backup downloads, inspection, importing and teacher management. Use trusted devices. Sessions last up to 30 days. Pending offline marks stay on the same browser until synchronized. The app requires a connection to sign in or load new pages.

The second D1 database keeps up to 14 opening and 14 nightly snapshots in the same Cloudflare account. The scheduled trigger runs at 20:00 UTC (23:00 Riyadh). Check the backup list after the first night and keep separate downloaded copies. The in-app estimates omit authentication, backing storage and some other traffic. Check the Cloudflare dashboard for actual quotas. Free quotas are account-wide. Exhausting them can interrupt service. No script upgrades the plan.

Keep production.json and owner-key.local (a digest) on your computer. Use the same folder for redeployment. If needed, run `npm run deploy -- --reset-owner` from standalone in that folder to rotate owner access. Do not share production files or exports.

For isolated local tests run `npm test` from standalone after npm ci. Optional mobile smoke test on Linux with Chromium and Python Playwright: MUSHAF_UI_TEST=1 npm test.
