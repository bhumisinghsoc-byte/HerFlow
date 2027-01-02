# HerFlow | Every flow has a story

[Try the public beta](https://herflow.bhumisingh-soc.workers.dev/) · [Community rules](https://herflow.bhumisingh-soc.workers.dev/privacy)

Adults can ask questions, write first-period memories and reply to fictional prompts or community discussions. A human reviews submissions before publication. Never include personal, identifying or medical details. This is a student project for peer support.

**Returning to a conversation.** Choose **Keep after I leave** in Preview to keep an original post or eligible reply after logout. Save the private code before submitting. Anyone who has it can view or remove that contribution. Use **My contributions → Manage a post from another visit** to return. Approved kept posts stay until withdrawal or moderation. Unreviewed kept submissions expire after seven days. Removing a parent thread removes its replies. No email or public profile is required.

**Temporary conversations (default).** Keep the page open and active. Closing the page or two minutes of inactivity requests deletion. Sessions expire within one hour. Check **My contributions** to view status or withdraw. Refresh discussions to read approved responses. Saved links and reactions clear on tab switch.

The hosted version runs on Cloudflare Workers with SQLite-backed Durable Objects. With Node 24 run `node build.mjs`, then `node worker-test.mjs`. Run `node worker-browser.mjs` with existing Chrome and Playwright for two-reader and moderator tests. See [HOSTING.md](HOSTING.md) for deployment details and limits.

**Private profiles (optional, adults only).** Open Private profile in Community. Save your random key offline in a password manager. There is no account recovery or email. Private aliases are not displayed on posts. Opt in separately when linking a kept contribution. Use My profile to see saved threads and changes in reply counts, manage mutes or delete the profile. Guest mode is still available. Only profile bookmarks persist. Saved this tab is temporary.

**Private diary (experimental).** One local encrypted notebook per profile on this device. Use fictional text during the beta. Save before switching tabs. No server sync, backup or reset. Clear session signs out. Delete your notebook separately before deleting a profile. Removing a profile does not withdraw posts. Use My contributions or the original codes to withdraw them.

**Limits.** A reaction is counted once per profile, not per verified person. Reply badges use the change in visible count since the last read. Mutes filter a linked profile or a guest session in your view only. They cannot prevent public reading. Credentials are bearer secrets. Anyone who copies one can impersonate the holder. The app has not received an independent security audit.

Teen participation, clinical assessment and clinician consultations are outside this beta.

---

# HerFlow 0.8.2 | Local moderation pilot

Requires Node.js 24. No package installation, accounts, subscriptions or network services are needed for the demo. Use a new folder when extracting this archive.



## License



HerFlow's original software is available under the [MIT License](LICENSE).

The name, logo and opening video have [separate brand and media terms](BRANDING.md).

Replace the branded assets before distributing your own version unless you have permission.

The bundled Anime.js retains its [original MIT notice](vendor/LICENSE-anime.txt).



## What changed since v0.8.1



Open **My First Period** to see the fictional scrapbook entries and any approved samples. Each is a paper letter inside a folded envelope. The paper rises once on entry. Hover or focus lifts the envelope, and dragging tilts it without opening it. Use Enter, Space or tap to read. Close returns to the wall. Escape clears the session except while dismissing search. Reduced motion skips the paper animation and tilt. No continuous background animation runs.



There is no personal diary store. This is a shared sample wall. Never enter private health information. No new storage, network services or permissions were added. The community title and footer buttons from 0.8.1 still open the same content. The video, ribbon logo and intro timing are unchanged. The landscape source is 1280 x 720 at 24 fps.



## Offline preview



Open HerFlow-Preview-v0.8.2.html directly in a browser. The HTML embeds the video, styling, local scripts and samples. Run node export.mjs from this folder to regenerate identical content as ../HerFlow-Garden.html. Discussion submission, live review, approved feeds and aggregate session counts need the local server. Offline sample actions are temporary.



## Components and licensing



- https://github.com/juliangarnier/anime (MIT). Existing vendored v4.2.2 handles paper movement, community arrivals, sprout and snake. See vendor/LICENSE-anime.txt.

- https://github.com/MengTo/threeui is a possible match for 3UI. Community code is MIT, with separate asset and font terms. Considered the hovering card treatment at https://threeui.com and implemented original CSS envelopes. No catalog assets used.

- https://github.com/serafimcloud/21st (MIT) and https://21st.dev/@ebnsina/components/stepper (listed MIT). Existing letter steps already cover selection, preview and confirmation. No code imported. Check each component individually.

- https://github.com/greensock/GSAP (GreenSock Standard License, https://gsap.com/standard-license/). Flip could animate layout changes. Existing transforms and Web Animations already handle the handoff.

- https://github.com/tengbao/vanta (MIT). WAVES would add a background renderer and constant motion. Kept the quiet cream backdrop.



Only the existing Anime.js bundle is used from this list. The other projects were reviewed as references.



## Regression checks



With existing Chrome and Playwright, run node export.mjs first. Run node letter-check.mjs for desktop keyboard, touch emulation, focus return, reduced motion and responsive screenshots. Run node card-check.mjs for both card actions online and offline. Additional checks below. Run from the extracted source folder. Test outputs go in the parent folder under work.



## Test the new discussion flow

Start the server with Start-HerFlow.cmd or node server.mjs. Use http://127.0.0.1:4174 in two tabs and /review in another. The older build on 4173 uses its own database. Existing v0.7 local data is reused when run from the same folder.

1. In Community, select Ask the community. Use invented text only. Preview before submitting. Return to My contributions for status and withdrawal.

2. Unlock the review desk with the key from this server's terminal. Approve or reject. On the other member tab select Refresh discussions. Open the question and add a reply. Approve it the same way.

3. Another member can report an approved question or reply. Reviewers can restore or remove the item. Flagged threads disappear from new feed reads and their replies are inaccessible through the public thread endpoint. Already displayed copies may remain until refresh.

4. Removing your question also deletes its replies. Reply authors can withdraw just their own replies. A session may have ten contributions. The input filter checks some contact patterns, not all sensitive data. A human reviews everything.

5. Typed questions, replies, flags and discussion decisions live only in SQLite TEMP tables in this server process. Restart clears them. A report is a temporary hold, not a durable safety record. Do not use for real disclosures. A moderator can view pending content. Anyone able to reach the loopback server can read approved discussions.

6. Run node discussion-browser.mjs with Chrome and Playwright for the two-member flow. Run node queue-test.mjs for API isolation. The standalone HTML export cannot use these routes.



## Letter walkthrough

1. Double-click Start-HerFlow.cmd on Windows, or run node server.mjs from this folder. Keep the terminal open. Do not share its temporary moderator key.

2. Open http://127.0.0.1:4174 in Chrome. Choose Write a letter, pick a sample, preview and send. Only a predefined sample number is accepted.

3. In another tab open http://127.0.0.1:4174/review and enter the key printed by the server. Approve or reject the pending letter. The desk locks on tab hiding, Escape, manual lock or two minutes without a review request. Re-enter the key to unlock.

4. In the original tab reopen My First Period to refresh. Only approved samples appear. Select Review status to inspect or withdraw your own sample. Do this within two minutes of inactivity.

5. Open a community thread, report its reply and confirm. In the desk choose Hide reply or Dismiss. Reopen the thread to see the result. This is a local simulation. Nothing is sent to a real moderator.

6. Stop with Ctrl+C. Restart rotates the operator key. Do not open index.html directly or expose this server to the internet.



## Boundaries and retention

- A member is a temporary browser tab, not an authenticated person. The server issues a random credential when needed. It stays in page memory. SQLite stores a digest, an expiry and opaque numeric ownership. One letter at a time per session. Only fictional letters from the picker and typed fictional test discussions. No real personal, medical or identifying data.

- Tab hiding closes private views and resets the visible feed while keeping the sample receipt for switching to review. Clear session, Escape, idle timeout and page exit request revocation and removal. Exit cleanup is best effort. Sessions and letters expire after an hour on the server. Refresh does not recover an abandoned receipt.

- Reports and minimal decision history are independent of member logout and expire after 24 hours. Hiding is temporary in this demo. Cleanup runs at startup, on requests and each minute while running. Closed databases remain on disk until next use. No secure erasure guarantee.

- demo-v07.sqlite is local and unencrypted. The previous v0.5 demo table is excluded from the new flow. Expired legacy rows are purged. The terminal key grants all review actions to its holder. Lock clears the UI key, not the server key. This is not staff authentication or an immutable audit log.

- For a hosted pilot, require Supabase Auth with verified eligibility, individual moderator roles and MFA, database policy tests, HTTPS, separate rate limits and independent review. The draft SQL is not applied. No cloud deployment or remote Git push.



## Engineering checks

Run node test.mjs and node queue-test.mjs. With Playwright and Chrome available, create ../work, run node export.mjs, node browser.mjs and node review-browser.mjs. The exported HTML is only an offline animation demo. The backend and review desk require the server.

- POST JSON routes require exact local Origin. Reads feed and hidden return approved sample numbers and hidden topic numbers. Session issues a bearer token. Member routes submit, status, withdraw, report and logout require it. Operator routes review/list and review/decide accept the separate startup credential. No tokens in URLs.

- Browser tests cover responsive views, an approved submission, withdrawal, flagging, hiding and desk lock. Server tests cover cross-member access, rejected actions, schema checks, expiry, persistence and stale decisions.

- Original Gemini intro included without audio, played at double speed. Anime.js 4.2.2 locally bundled under MIT in vendor. Stepper design reference https://21st.dev/%40ebnsina/components/stepper.



## Community and motion checks

Use Node 24 with Chrome and Playwright already available for these optional tests. Run node layout-check.mjs, node motion-audit.mjs after and node motion-check.mjs from this folder. Screenshots use ../work/after. The standalone HTML preview has sample interactions only. Use the local server for discussion, moderation and optional 60-second session counts.

