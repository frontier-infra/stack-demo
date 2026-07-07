#!/usr/bin/env bash
# Email jason@webdevtoday.com to escalate a feature request for operator
# approval (see ops/runbooks/patrol.md — Feature Escalation).
#
# Transport: $BLUEPRINT_MAIL_CMD if set (invoked as: $BLUEPRINT_MAIL_CMD <to> <subject>,
# body on stdin), else `mail` if installed, else prints the message and exits 1
# so you can wire your own mailer.
set -euo pipefail

ISSUE="${1:?usage: send-escalation-email.sh <issue-number>}"
REPO="frontier-infra/stack-demo"
TO="jason@webdevtoday.com"

TITLE=$(gh issue view "$ISSUE" --repo "$REPO" --json title --jq .title)
SUBJECT="The Workshop (stack-demo) feature request — issue #$ISSUE: $TITLE"
BODY=$(gh issue view "$ISSUE" --repo "$REPO" \
  --json url,author,body \
  --jq '"Issue: \(.url)\nAuthor: \(.author.login)\n\n\(.body)\n\n---\nClassified as a FEATURE REQUEST by patrol. Not auto-implemented.\nIf approved, hand it to the Feature station (ops/runbooks/patrol.md — Feature Pickup)."')

if [[ -n "${BLUEPRINT_MAIL_CMD:-}" ]]; then
  printf '%s' "$BODY" | $BLUEPRINT_MAIL_CMD "$TO" "$SUBJECT"
elif command -v mail >/dev/null 2>&1; then
  printf '%s' "$BODY" | mail -s "$SUBJECT" "$TO"
else
  printf 'No mail transport found. Set BLUEPRINT_MAIL_CMD or install `mail`.\n\nTo: %s\nSubject: %s\n\n%s\n' \
    "$TO" "$SUBJECT" "$BODY"
  exit 1
fi

echo "Escalation email for issue #$ISSUE sent to $TO"
