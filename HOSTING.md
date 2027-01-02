# HerFlow community hosting candidate

This folder contains the original licensed local pilot and a separate Cloudflare Worker candidate. The Worker is not the localhost server. Use node build.mjs to regenerate public/ and shared-*.mjs from the pilot sources before testing or publishing. Node 24 can run node worker-test.mjs with no additional packages. The optional node worker-browser.mjs uses an existing Playwright and Chrome setup. Both use a Node SQLite stand-in. Verify again with a real SQLite-backed Durable Object before inviting visitors.

## Configuration

Use the free Workers plan with the wrangler.jsonc configuration, a SQLite Durable Object named Community bound as COMMUNITY, and static assets from public/ only. Keep the root private to the deployment runtime. Never expose development files through the asset binding. Do not publish as a static site. Do not connect a production medical database.

Set MODERATOR_KEY only as a provider secret, using 32 cryptographically random bytes encoded as 64 lowercase hex characters. Never commit the value or share it in chat. Without a valid secret, the API rejects requests. The operator uses the secret on /review over HTTPS. No moderator has been provisioned by this package. Review the rules at /privacy, test two sessions and one reviewer with fictional examples on a protected preview, then check rate limits, expiry, withdrawal and the lock screen. Arrange ongoing moderation before opening to visitors.

## Limits

This is a moderated beta. Sharing defaults to temporary. Only explicit opt-in keeps approved posts beyond logout. The Worker adds kept_posts and feed_order tables on startup. Keep the expiry alarm enabled. Use the current retention-aware worker for rollbacks to avoid losing kept posts. Self-attested adults only. No personal health disclosures. No identity verification. Questions and replies require approval. The hosted build allows original letters alongside fictional samples. Approved letters use the Letter: title prefix. Replies to fictional prompts are separate moderated threads grouped by the prompt title. Saved links are in memory and clear on tab switch. Reactions are local. Closing a tab or two minutes idle requests logout and deletion of temporary items only. Sessions end within one hour. Reloading loses the token. A report hides a post pending review. Review metadata and sample reports expire after 24 hours. Expiry is logical and does not guarantee immediate removal from provider backups. The per-minute request throttle is best effort and resets on object eviction. The moderator secret is shared access, not multi-user staff authentication. Verify privacy obligations and arrange abuse handling before broader rollout.

See README.md for the original local demo, LICENSE for code and BRANDING.md for media.


### Profile beta

The hosted build loads profile.js through build.mjs and adds members, marked, muted and linked tables. The client derives a login proof and a separate AES-GCM notebook key from a random profile key via domain-separated HKDF. Treat the proof as a credential. Do not enable request body logging. No raw profile key or notebook is required by the API. Use only HTTPS. Browser compromise, malicious scripts or access to an unlocked profile can expose a diary. No key rotation or recovery is included.

Before promoting a release, run node build.mjs, node worker-test.mjs and node worker-browser.mjs using Node 24 and existing Chrome and Playwright. Test deployed forms with fictional data. Verify the moderation desk separately. Keep a compatible Worker version for rollback. Never revert to a version that purges kept posts on logout.
