#!/usr/bin/env bash
# Build the local Pāḷi dictionary lookup cache that `just dev` serves (docs/pali-dictionary.md §6).
#
# Usage: build-dictionary-cache.sh [FLAGS] [TAG]
set -euo pipefail

readonly SCRIPT_NAME="${0##*/}"
readonly DICTIONARY_REPO="winmetta/pali-myanmar-dictionaries"
readonly ARCHIVE="pali-lookup-shards.tar.zst"

# Help layout: see references/usage-help.md in the bash-scripting skill.
usage() {
    cat <<USAGE
Build the local dictionary lookup cache

Downloads the lookup shards of a release from ${DICTIONARY_REPO}, checks them
against the release's SHA256SUMS and unpacks them into
.cache/pali-dictionary/<TAG>/. \`just dev\` serves that folder to the Pāḷi
Dictionary page when it exists. Nothing is uploaded and no cloud account is used.

Usage: ${SCRIPT_NAME} [FLAGS] [TAG]

Arguments:
  [TAG]  The dictionary release [default: the one pinned in apps/web/package.json]

Flags:
  -f, --force  Rebuild even when the cache for TAG already exists
  -h, --help   Print help

Examples:
    \$ ${SCRIPT_NAME}
    \$ ${SCRIPT_NAME} --force v0.2.0
USAGE
}

die() {
    printf '%s: %s\n' "${SCRIPT_NAME}" "$1" >&2
    exit 1
}

require_commands() {
    local cmd
    for cmd in gh zstd tar shasum; do
        command -v "${cmd}" >/dev/null 2>&1 || die "${cmd} is not installed (try: mise use -g ${cmd})"
    done
}

# The release tag the app's @winmetta/pali-text dependency points at, e.g. v0.2.0.
pinned_tag() {
    local root="$1"
    sed -n 's|.*pali-myanmar-dictionaries/releases/download/\(v[0-9][^/]*\)/.*|\1|p' \
        "${root}/apps/web/package.json" | head -n 1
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
    local force=0 tag=""
    while [ "$#" -gt 0 ]; do
        case "$1" in
        -f | --force) force=1 ;;
        -h | --help)
            usage
            return 0
            ;;
        -*) die "unknown flag $1" ;;
        *) tag="$1" ;;
        esac
        shift
    done
    require_commands

    local root cache
    root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
    [ -n "${tag}" ] || tag="$(pinned_tag "${root}")"
    [ -n "${tag}" ] || die "no release tag found in apps/web/package.json; give TAG"
    cache="${root}/.cache/pali-dictionary"

    if [ "${force}" -eq 0 ] && [ -f "${cache}/${tag}/index.json" ]; then
        printf '%s: cache for %s already exists (use --force to rebuild)\n' "${SCRIPT_NAME}" "${tag}"
        printf '%s\n' "${tag}" >"${cache}/current"
        return 0
    fi

    local work
    work="$(mktemp -d)"
    # Expand now: the trap runs after main returns, when the local variable is gone.
    # shellcheck disable=SC2064
    trap "rm -rf '${work}'" EXIT
    download_and_unpack "${tag}" "${work}"
    mkdir -p "${cache}"
    rm -rf "${cache:?}/${tag}"
    mv "${work}/shards" "${cache}/${tag}"
    printf '%s\n' "${tag}" >"${cache}/current"
    printf 'Dictionary cache %s is ready in .cache/pali-dictionary/%s/. Now "just dev" serves it.\n' "${tag}" "${tag}"
}

main "$@"
