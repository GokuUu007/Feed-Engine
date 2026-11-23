# FeedEngine

FeedEngine is a static club-feed demo made with HTML5, CSS3, Bootstrap 5.3 CDN and vanilla JavaScript ES modules. It uses browser localStorage only; there is no account service or backend. Serve this folder locally (for example, with VS Code Live Server) and open `index.html`. ES modules and the seed JSON require a local HTTP server rather than a `file://` URL. Bootstrap is included from its CDN; the page itself makes no API requests.

## Demo behavior

Choose one of the six fictional demo members on the login page. Posts, follows, likes, comments and notifications persist in that browser profile. “Reset demo data” clears the demo session and data so the seed set is loaded again. Activity simulation only runs while its toggle is on and is paused when the page is closed. Notifications are local to the browser and are intentionally not push notifications.

Seed data is loaded from `data/users.json` and `data/events.json` on first use. The event flow is **event → EventBus.publish → fanout.js → recipient notification in localStorage → toast / notification centre**. Likes and comments notify the post author; follows notify the followed member; mentions notify matched users. An actor never gets their own notification. The feed is chronological, newest first, and paginates in batches of ten.

## In-place interactions

Likes and unlikes update the heart state and count on the affected post card. Comments append to the current post’s comment list, clear the comment field, and keep it focused. Follows update the follow button and the current profile’s following count. New posts appear at the top of the feed, clear the composer, and show the “Posted!” toast. Moderators can hide posts and authors can delete their own posts; each card is removed in place. These actions preserve the current page, scroll position, and activity simulator state. Reset demo data also reseeds the browser storage and redraws the demo-user list without reloading.

## Ambiguity notes

The brief’s “500+ seeded posts with comments, likes, follows” is represented as 520 local seeded posts and a compact follow graph, with a small set of seeded likes and comments on the featured posts. Follow suggestions use the six demo users. Notification dropdown is available from the bell on desktop; the notifications page works at all sizes.

All demo content and names are fictional. No profile photos, external data, image uploads, or real accounts are used.
