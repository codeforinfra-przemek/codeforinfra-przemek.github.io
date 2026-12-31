# CodeForInfra

[Open the blog](https://codeforinfra-przemek.github.io/) · [Read the first experiment](https://codeforinfra-przemek.github.io/building-a-blog-for-testing-ideas/) · [Try the demo](https://codeforinfra-przemek.github.io/tools/permalinks.html)

[![CodeForInfra home page showing the experiment, topic filters and earlier articles](_preview/home.jpg)](https://codeforinfra-przemek.github.io/)

A technical blog about testing ideas in network automation and infrastructure. The site uses Jekyll, Markdown, local fonts and plain JavaScript.

## Write a note

1. Copy [the template](_templates/note.md) to a new Markdown file at the root. Give the file a stable name.
2. Edit the title, summary and tags. Set `posted` to an ISO date in quotes, such as `"2026-12-31"`. Remove `published: false` when ready. Dates order the list. They do not schedule publication.
3. Put Jinja or Helm snippets between `{% raw %}` and `{% endraw %}` so Liquid preserves the braces. Close the raw block before including a working demo.
4. To add an experiment, put a self-contained HTML page under `tools/`, set `demo: /tools/name.html` and add `{% include demo.html %}` where the reader should try it. Set `repo` to a public source URL. See [the working example](building-a-blog-for-testing-ideas.md) and [the shared JS function](_includes/permalink-check.js).
5. Optional fields include `video`, `audio`, `cover` and `cover_alt`. Use a 1200 × 630 image in `assets/social/` for the link preview. Each article has a canonical URL. Sharing on LinkedIn requires a separate click and confirmation there.

The home page lists published pages with `layout: note`. New dated articles come first. The `old` tag puts earlier posts at the bottom in ascending `order`. The [Atom feed](feed.xml) includes dated entries.

## Build and check

With Jekyll 3.10 and Python 3.9+ installed, run the following from the repository root.

```sh
jekyll build --safe
python3 _checks/check.py
jekyll serve
```

Open [the local preview](http://127.0.0.1:4000/). Try the filters, the two themes, the demo and its standalone version.

## Publishing boundaries

The `_study/` directory holds earlier course notes outside the Pages build. Files and previous commits in this repository are public, including unpublished drafts. Keep sensitive drafts elsewhere. Before committing, inspect examples, logs, images and configuration for personal data and credentials.

Local Inter and Manrope fonts are distributed under their respective licenses in [assets/fonts](assets/fonts).
