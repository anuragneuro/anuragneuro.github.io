# anuragtyagimcw-cloud.github.io

Personal research website of Anurag Tyagi, built with Jekyll (which GitHub Pages runs automatically) plus plain HTML, CSS and JavaScript. No external JavaScript libraries.

## Where things live

| What | File |
|---|---|
| Front page (CV, project animations, gallery, contact) | `index.html` |
| Styles / colours | `assets/css/site.css` |
| Hero animation, project animation player, lightbox | `assets/js/site.js` |
| Downloadable CV | `assets/cv/Anurag_Tyagi_CV.pdf` |
| Photos | `assets/img/lab/`, `assets/img/gallery/` |
| Blog posts | `_posts/` |
| Protocol post template | `_drafts/protocol-template.md` |

## Writing a blog post (from the GitHub website)

1. Open the `_posts` folder and click **Add file → Create new file**.
2. Name it `YYYY-MM-DD-short-title.md`.
3. Paste the contents of `_drafts/protocol-template.md`, fill it in, and commit.

The site rebuilds in about a minute.

## Updating the CV

Replace `assets/cv/Anurag_Tyagi_CV.pdf` with a new file of the same name. Keep phone numbers and home address out of the public copy.

## Run locally (optional)

```
gem install jekyll kramdown-parser-gfm
jekyll serve
```
