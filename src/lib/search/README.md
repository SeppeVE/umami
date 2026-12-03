# Search engine data (fork addition)

Adds a **Search** page to each website (sidebar, under Growth) with clicks, impressions, CTR, a daily chart, top queries and top pages from Google Search Console and Bing Webmaster Tools.

The data is fetched server-side by `GET /api/websites/{websiteId}/search` and cached in memory for an hour. Only logged-in users can see it; share links don't include it.

The website's **domain** in Umami is used to find the matching property in each service. Each source is optional: if its environment variable is missing, the page shows setup instructions for it.

## Google Search Console

1. In [Google Cloud Console](https://console.cloud.google.com/), create (or pick) a project.
2. Enable the **Google Search Console API** (APIs & Services, Library).
3. Create a **service account** (IAM & Admin, Service Accounts). No roles are needed.
4. Open the service account, go to **Keys**, then **Add key**, **Create new key**, **JSON**. A `.json` file downloads.
5. In [Search Console](https://search.google.com/search-console), open the property, then **Settings**, **Users and permissions**, **Add user**. Paste the service account's email (`...@....iam.gserviceaccount.com`) with **Restricted** permission.
6. Set the environment variable on your Umami deploy:

```
GOOGLE_SEARCH_CONSOLE_CREDENTIALS=<contents of the JSON key file>
```

You can also paste the file base64-encoded (`base64 -w0 key.json`), which is easier in some dashboards.

Optional: `GOOGLE_SEARCH_CONSOLE_SITE=sc-domain:example.com` (or `https://example.com/`) to pick a property explicitly. Without it, a Domain property matching the website's domain is preferred over a URL-prefix one.

## Bing Webmaster Tools

1. In [Bing Webmaster Tools](https://www.bing.com/webmasters), open **Settings** (gear icon), then **API access**, then **API Key**, and generate a key.
2. Set the environment variable:

```
BING_WEBMASTER_API_KEY=<your key>
```

Optional: `BING_WEBMASTER_SITE_URL=https://example.com/` to pick a site explicitly.

## Notes

- Google data is usually 2 to 3 days behind. Recent days show as empty.
- Bing reports query and page data in weekly buckets for about the last six months, so those tables are approximate at the edges of the selected range. Bing's average position isn't shown because its API scaling isn't documented.
- Neither service has data on individual visitors, only totals per query and page.
