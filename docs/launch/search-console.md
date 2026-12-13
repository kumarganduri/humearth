# Add humearth.org to Google Search Console

About 10 minutes. You need the Google account you want to own the site in Search, and the Cloudflare login for humearth.org. Nothing here changes the site; it only proves to Google that you own the domain, then tells Google where the list of pages is.

## 1. Add the domain

1. Go to https://search.google.com/search-console and sign in.
2. Click **Add property** (top left, under the property menu).
3. Choose the left-hand box, **Domain**, type `humearth.org` and click **Continue**. (Domain covers `www`, `http` and `https` in one go.)
4. Google shows a **TXT record** that starts with `google-site-verification=`. Click **Copy**. Leave this tab open.

## 2. Prove you own it, in Cloudflare

1. In another tab, go to https://dash.cloudflare.com and open **humearth.org**.
2. In the left sidebar, click **DNS**, then **Records**.
3. Click **Add record** and fill in:
   - **Type:** TXT
   - **Name:** `@`
   - **Content:** paste the text you copied from Google
   - **TTL:** Auto
4. Click **Save**.

## 3. Verify

1. Back in the Search Console tab, click **Verify**.
2. If it says it couldn't find the record yet, wait 5 minutes and click **Verify** again. DNS changes can take a little while.

## 4. Submit the sitemap

1. In Search Console, with humearth.org selected, click **Sitemaps** in the left sidebar.
2. Under **Add a new sitemap**, type `sitemap.xml` (the box already shows `https://humearth.org/`) and click **Submit**.
3. The status should read **Success** within a minute or two, with about 69 pages discovered.

## Afterwards

- Google takes days to weeks to crawl and list the pages. Nothing to do meanwhile.
- After two or three weeks, **Performance** shows which searches show Hum and how often people click. A screenshot of that page is the most useful thing to send back.
- **Pages** (under Indexing) shows which pages Google has listed and why any were left out.
- Leave the TXT record in Cloudflare: removing it un-verifies the site.
