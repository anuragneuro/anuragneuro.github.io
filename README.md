# anuragneuro.github.io

Personal research website of Anurag Tyagi, built with Jekyll (which GitHub Pages runs automatically) plus plain HTML, CSS and JavaScript. The only JavaScript library is three.js, stored in `assets/vendor/` and loaded when a reader nears the 3D model or opens the 3D brain page.

## Where things live

| What | File |
|---|---|
| Front page (CV, project animations, gallery, contact) | `index.html` |
| Styles / colours | `assets/css/site.css` |
| Hero animation, project animation player, lightbox | `assets/js/site.js` |
| Sound effects (off until the reader presses Sound in the menu) | `assets/js/sound.js` |
| From gut to brain (game at /play/) | `play/index.html`, text and sources in `_data/journeys.yml`, 3D in `assets/js/gut-brain.js` |
| Downloadable CV | `assets/cv/Anurag_Tyagi_CV.pdf` |
| 3D brain page | `brain/index.html`, `assets/js/brain-atlas.js`; the text for each part is in `_data/brain.yml` |
| 3D brain shapes | `assets/data/brain-atlas.bin`, made from the Allen Human Reference Atlas 3D (CC BY 4.0, credited on the page; keep the credit) |
| Photos | `assets/img/lab/`, `assets/img/gallery/` |
| Blog posts | `_posts/blog/` (listed at /blog/) |
| Protocols | `_posts/protocols/` (listed at /protocols/) |
| Paper of the month | `_posts/papers/` (listed at /papers/) |
| Bookshelf | `_books/` (listed at /books/) |
| Online editor settings | `.pages.yml` (Pages CMS) |
| Images uploaded through the editor | `assets/img/uploads/` |

## Writing a blog post or protocol (no code)

1. Go to https://app.pagescms.org and sign in with GitHub.
2. Open `anuragneuro.github.io`. You'll see **Blog posts** and **Protocols** in the sidebar.
3. Click **Add an entry** (or open one of the starter outlines), write, and save.
4. Posts stay hidden until **Published** is switched on. Once you save with it on, the site updates in about a minute.

Blog categories: Science, Project, Methods, Paper notes, Notes. Readers can filter by category on /blog/.

You can also add a file directly on GitHub: put it in `_posts/blog/` or `_posts/protocols/`, named `YYYY-MM-DD-short-title.md`, and copy the front matter from an existing post.

## Adding a book

In Pages CMS, open **Bookshelf** and click **Add an entry**. Fill in the title, author and genre shelf, and paste the ISBN from the back of the book: the front cover is then fetched from Open Library, and a copy is saved in `assets/img/covers/` within a few minutes. If the wrong cover or none appears, upload your own under **Cover image**. Write your thoughts in **My overview** whenever you're ready, and change **Status** when you finish the book.

The shelves and their order are set at the top of `books/index.html`. A new genre has to be added both there and in `.pages.yml`.

## Adding a front-page photo

Each photo in `assets/img/lab/` and `assets/img/gallery/` has a 640-pixel-wide copy with the same name in the `small/` folder next to it, which phones load instead. Add both files, then list the photo in `index.html` with the width and height of the full file (see `_includes/photo.html`).

## Updating the CV

Replace `assets/cv/Anurag_Tyagi_CV.pdf` with a new file of the same name. Keep phone numbers and home address out of the public copy.

## Run locally (optional)

```
gem install jekyll kramdown-parser-gfm
jekyll serve
```
