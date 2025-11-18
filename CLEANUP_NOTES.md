Cleanup summary

Removed or neutralized development/test-only files and routes to make project clearer.

Files neutralized (content replaced with a placeholder explaining removal):
- debug-email.js (dev email debug tool)
- test-email.js (dev email test script)
- contact-test.html (test contact page)
- contact-test-new.html (test contact page)
- cookies.txt (local exported cookie file)
- new_fixed_user.js (local profile helper)
- check-users.js (one-off DB user inspect script)
- user-server.html (demo login page)
- user-port-detector.html (client-side redirect helper)

Code changes:
- Removed the `/contact-test` route in `server.js` which served `contact-test.html`.

Notes:
- Files were neutralized (overwritten with a short placeholder) instead of being deleted so you can still restore them from history if needed.
- If you want me to permanently delete these files from the workspace, I can do that next.
- I did not remove console debug logs inside main app files (HTML/JS) since many are interwoven with app logic; tell me if you'd like those pruned as well.

Next steps (optional):
- Permanently delete the neutralized files.
- Remove or reduce noisy `console.log`/debug blocks across `*.js` and `*.html` files.
- Run the app and full integration tests to verify behavior.

If you'd like permanent deletion or further cleanup (trim debug logs, remove unused npm deps), tell me which you prefer and I'll continue.
