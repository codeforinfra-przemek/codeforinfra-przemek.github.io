---
layout: note
title: Building a blog for testing ideas
summary: Eighteen Markdown files pointed to one URL. That gave me the first experiment for this blog.
posted: '2026-12-31'
tags: [Jekyll, JavaScript]
permalink: /building-a-blog-for-testing-ideas/
demo: /tools/permalinks.html
demo_title: 'Experiment 01 · Duplicate paths'
repo: https://github.com/codeforinfra-przemek/codeforinfra-przemek.github.io/blob/main/_includes/permalink-check.js
cover: /assets/social/testing-ideas.png
cover_alt: 'Building a blog for testing ideas · CodeForInfra'
---

My old home page linked to five articles. One was about managing Ansible Controller from Git. I wanted to keep its URL when I rebuilt the site, so I looked for the file that owned it.

I found eighteen.

## Does hiding a link keep a note out of the build?

I had assumed I could keep study notes alongside published articles as long as I left them off the home page. That assumption was easy to test. I looked at the YAML front matter at the top of each Markdown file and grouped the files by their declared permalink.

The Ansible article and seventeen study notes all contained the same line.

```yaml
permalink: /ansible-desired-state.html
```

Jekyll reads that setting when it decides where to write a page. Removing a link from my hand-written index did nothing to change the destination. Several different inputs could still try to write the same file.

## A small tool inside a post

I like the way [Simon Willison builds small HTML tools](https://simonwillison.net/2025/Dec/10/html-tools/). I wanted to try that here. If an idea fits in a few lines of code, you should be able to change the input while you read about it.

Click **Replay 18 files** to reproduce the collision. Then try **Load fixed paths** to compare the article URLs from the current build. You can also paste your own paths.

{% include demo.html %}

Try replacing the input with these two lines.

```text
/notes/
/notes/index.html
```

The strings differ, but both lead to the same output file. That’s why the checker adds `index.html` to directory paths before it groups them.

## The code behind the experiment

```javascript
{% include permalink-check.js %}
```

The code block and the tool use the same JavaScript file. Jekyll includes it once as text in this article and once inside a script in the standalone tool. If I change the function, the next build updates both.

The checker only sees the paths you give it. It cannot tell whether a page is published or work out a URL from a Jekyll configuration. For the second example, Jekyll supplies the article URLs at build time.

## What changed

I kept [the Ansible article](/ansible-desired-state.html) at its original URL and separated the study notes from the public article list. The home page now builds its list from the published notes. The five earlier articles carry the tag [old](/#tag=old) and sit below the new work.

At launch, the five archived articles and this post produced **six distinct output paths**. There’s a useful difference between checking the count of links on a page and checking where the files actually land. I’d been looking at the wrong end of the process.

That’s what I want this blog to be for. Start with something I think I know, build a small test, and leave the code and the result together so someone else can try to prove me wrong.
