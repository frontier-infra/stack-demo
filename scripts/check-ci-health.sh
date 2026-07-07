#!/usr/bin/env bash
# CI health for main. Exit 0 when green, 1 when red.
# --auto-issue files a GitHub bug issue when red (skipped if one is already open).
set -euo pipefail

REPO="frontier-infra/stack-demo"
BRANCH="main"

read -r CONCLUSION URL TITLE <<<"$(gh run list --repo "$REPO" --branch "$BRANCH" \
  --status completed --limit 1 \
  --json conclusion,url,displayTitle \
  --jq '.[0] | "\(.conclusion) \(.url) \(.displayTitle)"')" || true

if [[ -z "${CONCLUSION:-}" || "$CONCLUSION" == "null" ]]; then
  echo "No completed CI runs found on $BRANCH — nothing to check."
  exit 0
fi

if [[ "$CONCLUSION" == "success" ]]; then
  echo "CI green on $BRANCH."
  exit 0
fi

echo "CI $CONCLUSION on $BRANCH: $TITLE"
echo "$URL"

if [[ "${1:-}" == "--auto-issue" ]]; then
  EXISTING=$(gh issue list --repo "$REPO" --state open \
    --search "CI red on $BRANCH in:title" \
    --json number --jq '.[0].number // empty')
  if [[ -n "$EXISTING" ]]; then
    echo "Open CI issue #$EXISTING already exists — not filing another."
  else
    gh issue create --repo "$REPO" \
      --title "CI red on $BRANCH: $TITLE" \
      --body "Latest completed CI run on \`$BRANCH\` concluded \`$CONCLUSION\`.

Run: $URL

Filed automatically by \`scripts/check-ci-health.sh\` (patrol loop). CI-failure issues are classified as bugs."
  fi
fi

exit 1
