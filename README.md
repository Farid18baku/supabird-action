# SupaBird Social Post

Schedule or publish a post to X, LinkedIn, Threads and Bluesky from a GitHub Actions workflow with [SupaBird](https://supabird.io), your social media growth agent. Use it to announce a release, a changelog or a new blog post.

## Setup

1. Sign in at [x.supabird.io](https://x.supabird.io). The SupaBird API needs a Pro plan or a trial.
2. Open **Profile**, then **API & Apps**, and create an API key (it starts with `sb_live_`).
3. In your repository, go to **Settings, Secrets and variables, Actions** and add a secret named `SUPABIRD_API_KEY` with that key.

## Example: announce every release

```yaml
name: Announce release

on:
  release:
    types: [published]

jobs:
  announce:
    runs-on: ubuntu-latest
    steps:
      - uses: Farid18baku/supabird-action@v1
        with:
          api-key: ${{ secrets.SUPABIRD_API_KEY }}
          text: |
            ${{ github.event.repository.name }} ${{ github.event.release.tag_name }} is out.
            ${{ github.event.release.html_url }}
          networks: x,linkedin,threads
          when: next_slot
```

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `api-key` | yes | | Your SupaBird API key. Pass it from a secret. |
| `text` | yes | | The post text. |
| `networks` | no | `x` | Comma-separated: `x`, `linkedin`, `threads`, `bluesky`, `instagram`, `tiktok` or `all`. Instagram and TikTok need media, which this action does not send. |
| `when` | no | `next_slot` | `next_slot` (your next free posting slot within 8 days), `now` (publishes within about a minute) or `scheduled`. |
| `scheduled-at` | when `when` is `scheduled` | | ISO 8601 time in the future, for example `2026-12-24T09:00:00Z`. |
| `social-set` | no | | Name, id or handle of the social set to post as. Needed when your account has several. |

## Outputs

| Output | Description |
| --- | --- |
| `post-id` | The SupaBird post id. |
| `status` | The post status, for example `scheduled`. |
| `scheduled-at` | The time the post is scheduled for, when SupaBird returns one. |

## Notes

- `next_slot` needs a free posting slot in the next 8 days. Set your slots in SupaBird.
- The action retries once or twice when SupaBird answers 429 (60 requests per minute, 20 writes per minute).
- SupaBird has no idempotency key, so re-running a workflow posts again.
- The API key is masked in the workflow log. Never put it in the workflow file.
- To cancel a scheduled post, call `DELETE https://api.supabird.io/v1/posts/{post-id}` with the same key, or unschedule it in SupaBird.

## Links

[SupaBird](https://supabird.io) · [API docs](https://api.supabird.io/v1/docs) · [Privacy](https://supabird.io/privacy) · [Terms](https://supabird.io/terms) · Support: farid@supabird.io

MIT licensed.
