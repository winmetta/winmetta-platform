#!/usr/bin/env bash
# Put the Pāḷi dictionary's lookup shards on the site's CDN (docs/pali-dictionary.md §6).
#
# Usage: publish-dictionary-shards.sh [FLAGS] <TAG>
set -euo pipefail

readonly SCRIPT_NAME="${0##*/}"
readonly DICTIONARY_REPO="winmetta/pali-myanmar-dictionaries"
readonly WINMETTA_ACCOUNT_ID="591129296650"
readonly ARCHIVE="pali-lookup-shards.tar.zst"
readonly IMMUTABLE="public, max-age=31536000, immutable"

# Help layout: see references/usage-help.md in the bash-scripting skill.
usage() {
    cat <<USAGE
Upload a dictionary release's lookup shards to the site bucket

Downloads the shards archive of release TAG from ${DICTIONARY_REPO}, checks it
against the release's SHA256SUMS, unpacks it and copies the files to
s3://<SITE_BUCKET>/dict-data/<TAG>/ with a one-year immutable cache. A new
release goes to a new folder, so an old page never meets files built with
another key version. The site deploy leaves dict-data/ alone.

Writing to the bucket changes production: run it with the winmetta AWS profile
and only after approval. Use --dry-run first.

Usage: ${SCRIPT_NAME} [FLAGS] <TAG>

Arguments:
  <TAG>  The dictionary release, for example v0.2.0

Flags:
  -b, --bucket <NAME>  The site bucket [default: \$SITE_BUCKET]
  -n, --dry-run        Show what would be uploaded, upload nothing
  -h, --help           Print help

Examples:
    \$ AWS_PROFILE=winmetta-admin SITE_BUCKET=<bucket> ${SCRIPT_NAME} --dry-run v0.2.0
USAGE
}

die() {
    printf '%s: %s\n' "${SCRIPT_NAME}" "$1" >&2
    exit 1
}

require_commands() {
    local cmd
    for cmd in gh zstd tar aws; do
        command -v "${cmd}" >/dev/null 2>&1 || die "${cmd} is not installed"
    done
}

check_account() {
    local account
    account="$(aws sts get-caller-identity --query Account --output text)"
    [ "${account}" = "${WINMETTA_ACCOUNT_ID}" ] ||
        die "AWS account ${account} is not the Win Metta account; stopping"
}

verify_archive() {
    local dir="$1" expected actual
    expected="$(awk -v name="${ARCHIVE}" '$2 == name {print $1}' "${dir}/SHA256SUMS")"
    [ -n "${expected}" ] || die "SHA256SUMS has no line for ${ARCHIVE}"
    actual="$(shasum -a 256 "${dir}/${ARCHIVE}" | awk '{print $1}')"
    [ "${expected}" = "${actual}" ] || die "checksum mismatch for ${ARCHIVE}"
}

download_and_unpack() {
    local tag="$1" work="$2"
    gh release download "${tag}" --repo "${DICTIONARY_REPO}" \
        --pattern "${ARCHIVE}" --pattern SHA256SUMS --dir "${work}"
    verify_archive "${work}"
    mkdir -p "${work}/shards"
    zstd -dc "${work}/${ARCHIVE}" | tar -x -C "${work}/shards"
    [ -f "${work}/shards/index.json" ] || die "the archive has no index.json"
}

main() {
    local bucket="${SITE_BUCKET:-}" dry_run=() tag=""
    while [ "$#" -gt 0 ]; do
        case "$1" in
        -b | --bucket)
            [ "$#" -ge 2 ] || die "$1 needs a value"
            bucket="$2"
            shift
            ;;
        -n | --dry-run) dry_run=(--dryrun) ;;
        -h | --help)
            usage
            return 0
            ;;
        -*) die "unknown flag $1" ;;
        *) tag="$1" ;;
        esac
        shift
    done
    [ -n "${tag}" ] || die "give the release TAG (see --help)"
    [ -n "${bucket}" ] || die "give the bucket with --bucket or SITE_BUCKET"
    require_commands
    check_account

    local work
    work="$(mktemp -d)"
    # Expand now: the trap runs after main returns, when the local variable is gone.
    # shellcheck disable=SC2064
    trap "rm -rf '${work}'" EXIT
    download_and_unpack "${tag}" "${work}"
    aws s3 sync "${work}/shards" "s3://${bucket}/dict-data/${tag}" \
        --cache-control "${IMMUTABLE}" --size-only --only-show-errors \
        ${dry_run[@]+"${dry_run[@]}"}
    printf 'Shards of %s are at s3://%s/dict-data/%s/ (page setting: PUBLIC_PALI_DATA_URL=<site>/dict-data/%s)\n' \
        "${tag}" "${bucket}" "${tag}" "${tag}"
}

main "$@"
