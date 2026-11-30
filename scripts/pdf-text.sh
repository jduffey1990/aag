#!/bin/sh
# Extracts the text layer of every mirrored PDF into reference/assets/pdf-text/.
# Run after scripts/mirror.mjs, which wipes and rebuilds reference/.
# Requires pdftotext (brew install poppler).
#
# Two files per PDF:
#   <name>.txt         reading-order text, the source for Markdown conversion
#                      and for the word-for-word carry-over check.
#   <name>.layout.txt  physical layout preserved, for reading tables, columns
#                      and form fields. Reference only.
set -eu

root="$(cd "$(dirname "$0")/.." && pwd)"
src="$root/reference/assets/pdfs"
out="${1:-$root/reference/assets/pdf-text}"

mkdir -p "$out"
for pdf in "$src"/*.pdf; do
  name="$(basename "$pdf" .pdf)"
  pdftotext -enc UTF-8 "$pdf" "$out/$name.txt"
  pdftotext -enc UTF-8 -layout "$pdf" "$out/$name.layout.txt"
done
ls "$out" | wc -l | xargs echo "files written:"
