# Deploying Summa

The site runs on Cloudflare Workers with Static Assets. There is no server process, database, application secret, or build step.

## From a source archive

Extract the source archive and open the folder containing `package.json`. If you already have a Git checkout, skip this step. Create an empty remote repository, replace `YOUR_REPOSITORY_URL` below and run the following.

```sh
git init -b main
git add .
git commit -m "Initial Summa release"
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

## Cloudflare Workers

Static asset serving, custom 404 handling, and the `summa.page` custom domain are configured in [wrangler.jsonc](../wrangler.jsonc). Every file needed by the browser is in [public/](../public/).

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | Repository root |
| Build command | Leave blank |
| Deploy command | `npx wrangler deploy` |

1. Add `summa.page` to your Cloudflare account and activate its Cloudflare nameservers. Preserve existing DNS records, including any mail records.
2. In the Cloudflare dashboard, create a Worker by connecting the Git repository using the settings above. Make sure the Worker name matches `"name"` in [wrangler.jsonc](../wrangler.jsonc).
3. On deploy, Wrangler attaches `summa.page` as a Custom Domain and disables the default `workers.dev` route (`"workers_dev": false`). Wait for the domain and certificate to become active, then open Calculator, Graph, and Table and try the keyboard.
4. If you serve a www alias, configure a permanent redirect to `https://summa.page/` using Cloudflare Redirect Rules.

For a manual deployment from the command line, run `npx wrangler deploy` from the repository root. Use Git integration from the start for automatic deployments on push.

## Search and link previews

- The page title, description, canonical URL, social metadata and JSON-LD live in [index.html](../public/index.html). The link preview is a 1200 × 630 screenshot. Browsers load the calculator without downloading that screenshot.
- The [headers](../public/_headers) discourage indexing the default `workers.dev` hostname. The custom domain is the canonical site. A top-level [404 page](../public/404.html) paired with `"not_found_handling": "404-page"` in [wrangler.jsonc](../wrangler.jsonc) returns HTTP 404 for unknown paths.
- After DNS is active, verify that the homepage responds with HTTP 200 and has no `X-Robots-Tag: noindex` header. Check the [favicon](https://summa.page/favicon.svg), [preview image](https://summa.page/preview.png), [robots file](https://summa.page/robots.txt) and [sitemap](https://summa.page/sitemap.xml).
- Verify the domain in [Google Search Console](https://search.google.com/search-console/), submit `https://summa.page/sitemap.xml`, and inspect the homepage URL. Google decides when to crawl and how to display each result.

## Hosting a fork

Replace `summa.page` in the page metadata, robots file, sitemap, package metadata, browser tests and documentation with your production hostname. Update `"name"` in [wrangler.jsonc](../wrangler.jsonc) if your Worker has a different name, and adjust the `workers.dev` header rule in [public/_headers](../public/_headers) if you intend to use a `workers.dev` address as your primary website.
