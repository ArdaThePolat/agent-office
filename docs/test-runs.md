# Test runs

Newest first: date, command, setup, what ran, the numbers, failed runs included.

## 2026-12-09: GitHub PR links and the add review dialog

- Change: the review room links PRs to `https://github.com/<githubOrg>/<repo>/pull/<n>` (config
  `reviews.githubOrg`; the old `bitbucketWorkspace` is no longer read), and add review takes GitHub PR
  links and `repo#123`, refusing Bitbucket links and another organization's.
- Command: `tests/page-test.sh` (headless Chrome, a stand-in for the app: a fake bridge that records what
  the page posts). 32 checks, all passed: link parsing and refusals (repo page, issue, Bitbucket, a
  look-alike host, `javascript:`, a path-escape name, a huge number), the links on a running review's
  desk, a queued PR and a shelf entry, no link without `githubOrg`, the message sent to the bridge
  (`reviewNow: <repo>#<n>`), each answer the reviewer logs (queued first now / every desk busy, already
  queued, ignored with its reason), old and unrelated answers ignored, the timeout, no button without a
  state folder.
- The same tests against the previous `web/office.html` (Bitbucket) fail at the first check.
- Dev app (`scripts/build-app.sh --dev`, scratch review state with `githubOrg` set, config reset to `{}`
  afterwards): it compiled; the review room drew the running review and the button under the couch;
  clicking the button opened the dialog with the GitHub placeholder, and Add on the empty field showed
  the GitHub message.
- Not run: typing a link into the dialog in the dev app (background control cannot give the web view
  keyboard focus), opening a PR link from a desk, and a real reviewer answering a request.
