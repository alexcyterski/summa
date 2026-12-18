# Deploying Summa

The site runs on Cloudflare Pages. There is no server process, database, application secret, or build step.

## From a source archive

Extract the source archive and open the folder containing `package.json`. If you already have a Git checkout, skip this step. Create an empty remote repository, replace `YOUR_REPOSITORY_URL` below and run the following.

```sh
git init -b main
git add .
git commit -m "Initial Summa release"
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

## Cloudflare Pages

Every file needed by the browser is in [public/](../public/).

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Repository root |
| Build command | Leave blank, or use `exit 0` if required |
| Build output directory | `public` |

1. In **Workers & Pages**, create a Pages project and connect the Git repository using the settings above.
2. Check the deployment on the assigned Pages URL. Open Calculator, Graph, and Table and try the keyboard.
3. For the apex domain `summa.page`, add the domain to the same Cloudflare account as the Pages project and activate its Cloudflare nameservers. Preserve existing DNS records, including any mail records.
4. In the Pages project, open **Custom domains**, add `summa.page`, and follow the DNS prompts. Wait for the domain and certificate to become active.
5. If you serve a www alias, configure a permanent redirect to `https://summa.page/` using Cloudflare Redirect Rules.

For a manual deployment, create a **Direct Upload** project and upload a ZIP with `index.html` at the archive root. Use Git integration from the start for automatic deployments on push.

## Search and link previews

- The page title, description, canonical URL, social metadata and JSON-LD live in [index.html](../public/index.html). The link preview is a 1200 × 630 screenshot. Browsers load the calculator without downloading that screenshot.
- The [headers](../public/_headers) discourage indexing the default Pages hostname. The custom domain is the canonical site. A top-level [404 page](../public/404.html) lets Pages return HTTP 404 for unknown paths.
- After DNS is active, verify that the homepage responds with HTTP 200 and has no `X-Robots-Tag: noindex` header. Check the [favicon](https://summa.page/favicon.svg), [preview image](https://summa.page/preview.png), [robots file](https://summa.page/robots.txt) and [sitemap](https://summa.page/sitemap.xml).
- Verify the domain in [Google Search Console](https://search.google.com/search-console/), submit `https://summa.page/sitemap.xml`, and inspect the homepage URL. Google decides when to crawl and how to display each result.

## Hosting a fork

Replace `summa.page` in the page metadata, robots file, sitemap, package metadata, browser tests and documentation with your production hostname. Adjust the Pages header rule if you intend to use a pages.dev address as your primary website.
