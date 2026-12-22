# Connect this GitHub repository to Workers Free

Use [Cloudflare Workers & Pages](https://dash.cloudflare.com/) → Create application → Import a repository (or Continue with GitHub). Grant the Cloudflare GitHub app access just to AhmedAlnahdi/mushaf-muallim. Choose a Worker with static assets. Use a new Worker name matching the configuration below. These instructions assume that the database names below are unused or already belong to this deployment.

| Setting | Value |
| --- | --- |
| Worker name | `mushaf-muallim` |
| Production branch | `main` |
| Root directory | `standalone` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variable | `NODE_VERSION` = `24` |
| Preview builds on other branches | Off |

1. Deploy with the standard Workers Builds token. If prompted, create the free workers.dev subdomain. Wrangler is configured to provision D1 databases `mushaf-muallim-db` (binding `DB`) and `mushaf-muallim-backups` (binding `BACKUPS`). Verify both in the Worker's Bindings. If the log reports missing D1 provisioning permission, grant the build token D1 Edit on this account and retry. Keep the names and bindings stable across updates.
2. Open the deployed **Worker → Settings → Variables and Secrets → Add**. Select **Secret**, name it `OWNER_CODE`, and paste a random 32-character password from your password manager. Save and deploy. This must be a runtime secret. Never put it in GitHub, the build settings, chat or the public frontend. No visitor can claim ownership before you set it.
3. Visit the workers.dev URL and sign in with that code. This initializes both database schemas. To rotate your owner code, replace the secret and sign in again. Old owner sessions lose access on their next request.
4. Before adding any students, transfer any existing data. Wait for pending edits to sync on all devices. On the original site choose **النسخ الاحتياطي والاستخدام → تنزيل نسخة الآن**. Keep the JSON private. In the new site choose **إدارة المعلّمين → استيراد نسخة إلى مصحف فارغ**. This accepts muallim-v1 backups up to 1.5 MB. Verify student counts and markings. The sites do not sync with each other.
5. Choose **إدارة المعلّمين**, enter a name, and select **إضافة معلّم وإنشاء رمز**. Repeat for each teacher who should see all active students. Copy each teacher's separate code while it is displayed. Send it privately with the URL. Anyone with that code has teacher access until it is rotated or revoked. Test the teacher account in a private window and verify that the backup controls are hidden.
6. Check **النسخ الاحتياطي والاستخدام** after the first visit and after 11 PM in Riyadh (20:00 UTC). Keep separate offline backups too. Review the [operating notes](standalone/README.md#operations) and [Cloudflare build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

Future pushes to main trigger deployment. Git history stores code, not your students or their markings. Rolling back code does not restore a database. Never commit backup JSON, session data, secrets or local database files.
