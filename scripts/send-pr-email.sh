#!/usr/bin/env bash
# Email jason@webdevtoday.com about a PR. Run ONLY after CI is green and code
# review is clear (Gate 3 in ops/runbooks/pr-workflow.md).
#
# Transport: $BLUEPRINT_MAIL_CMD if set (invoked as: $BLUEPRINT_MAIL_CMD <to> <subject>,
# body on stdin), else `mail` if installed, else prints the message and exits 1
# so you can wire your own mailer.
set -euo pipefail

PR="${1:?usage: send-pr-email.sh <pr-number>}"
REPO="frontier-infra/stack-demo"
TO="jason@webdevtoday.com"

TITLE=$(gh pr view "$PR" --repo "$REPO" --json title --jq .title)
SUBJECT="The Workshop (stack-demo) PR #$PR — $TITLE"
BODY=$(gh pr view "$PR" --repo "$REPO" \
  --json url,author,headRefName,additions,deletions,body \
  --jq '"PR: \(.url)\nBranch: \(.headRefName)\nAuthor: \(.author.login)\nDiff: +\(.additions) / -\(.deletions)\n\n\(.body)"')
DIFFSTAT=$(gh pr diff "$PR" --repo "$REPO" --name-only 2>/dev/null | head -50 || true)

FULL_BODY=$(printf '%s\n\nChanged files:\n%s\n' "$BODY" "$DIFFSTAT")

if [[ -n "${BLUEPRINT_MAIL_CMD:-}" ]]; then
  printf '%s' "$FULL_BODY" | $BLUEPRINT_MAIL_CMD "$TO" "$SUBJECT"
elif command -v mail >/dev/null 2>&1; then
  printf '%s' "$FULL_BODY" | mail -s "$SUBJECT" "$TO"
else
  printf 'No mail transport found. Set BLUEPRINT_MAIL_CMD or install `mail`.\n\nTo: %s\nSubject: %s\n\n%s\n' \
    "$TO" "$SUBJECT" "$FULL_BODY"
  exit 1
fi

echo "PR email for #$PR sent to $TO"
