# Word selection trial

Run from the repository root with Python 3 and Node 20+. The two site JSON files are precomputed. The build uses the unmodified outlines from the QCF_P381 and QCF_P484 page fonts for an experimental prototype. King Fahad Complex retains the font rights. Verify distribution terms and arrange an independent recitation and typography review before any wider rollout.

- Install fonttools for the extraction. The offline experiment also uses scipy and numpy.
- Run `python tools/prepare.py /tmp/madina` with the input cache directory of your choice. If a file is absent the script fetches the font or Quran.com data. It checks the exact file hashes. An upstream metadata change may require comparison even if the text did not change.
- Run `node tools/test.mjs` to check word and line counts, mark labels, hit tests from the centers, and repeated-mark aggregation.
- Run `python tools/probe.py /tmp/madina` for the separate experiment. It does not publish additional pages or overwrite the reviewed data.

Each entry in picks381 and picks484 corresponds to one word in reading order. Each hex digit is the index of a contour retained after filtering tiny components. A bracketed pair forms one tanween mark. The supplementary signs are keyed separately in prepare.py. This compact table is edition-specific and depends on the exact font and word segmentation. These are manually assigned contour IDs, with shape checks, not certified ground truth.

The experiment compares nearest outline templates from one page to manually assigned contours on the other. It rejects entire words if the recognized counts per kind differ from the Unicode reference. The two pages informed development. This is a consistency check, not a blind estimate of accuracy. On the other three pages there is no manually labeled reference. Only counts are compared, not positions. Uncommon marks outside BASIC and EXTRA, pause signs and letter shapes are out of scope. The experiment cannot certify a page.

## Full 604-page review

The teacher view still uses two manually mapped pages. The review view uses a separate queue. Run from the site root with a new external cache folder when the sources or extractor change. The full run reuses existing raw page files.

1. Run `python tools/cache.py /tmp/madina` to prepare QCF V1 page fonts and Quran.com chapter data. The upstream font archive is about 465 MB. Keep it outside the site.
2. Run `python tools/full.py /tmp/madina` with NumPy, SciPy and fontTools to generate the raw proposals. This uses both annotated pages as templates and calls the hash checks for those sources.
3. Run `python tools/build_review.py /tmp/madina` to write the review items under dist/check and the full numerical audit under the external cache. The baseline targets follow the original matcher. Rare signs are extra checks. U+06E4 appears on 26 sajdah words in this source and is excluded from manual circle placement. The three two-word entries preserve both outlines.
4. Run `python tools/fit_tanween.py` and then `python tools/pack.py` to update the static batches.
5. Run `node tools/test.mjs` to check both teaching pages and the count, IDs, labels and geometry of all review items. Match counts cannot certify correct assignments. Spot checks are drawn once per page from the remaining words.

Review decisions are stored locally under muallim.review.qpc1.1 and exported separately from student logs. The mark positions in each answer are keyed by the unchanged Unicode code-point indices in text_qpc_hafs. Validate against the original page, queue ID, text, version and positions before incorporating corrected coordinates into a future teaching view.

## Combined shaddah targets

The teacher and reviewer share the Harakat grouping logic. The raw boxes, original text, history and exported review keys stay at their original code point positions. The UI groups shaddah with the adjacent short vowel or tanween. A separate kasrah remains visible below the letter and both outlines have one shared selection. Teacher events at either original position count against the same target. Undo still acts on a single event. Use the optional fine adjustment in review to align a single component. An unplaced component still requires a position before approval.

Run `node tools/test.mjs /tmp/madina/audit/positions.jsonl` after generating the full inventory to verify grouping across the entire edition, as well as the interactive pages.

## Superscript alif with maddah

The same interaction groups U+0670 followed immediately by U+0653. A tap on either part resolves to the original superscript alif offset. Ordinary alif, isolated superscript alif, shaddah, and other maddah contexts retain their own handling. Both raw positions remain in review exports. The original audit remains a baseline for comparison.

The file alif-contours.json identifies the 64 visually inspected QPC V1 words with a continuous alif and maddah contour. Each record contains the filtered contour index and a digest of the original outline used to check the font edition. In build_review.py the union of the two proposed boxes matches that contour. The division into sub-boxes is approximate and adjustable. All affected words remain in the review queue with the same keys. Existing user decisions still take precedence. The updated proposals leave 327 missing positions in 325 words.

After rebuilding the queue, run `python tools/fit_tanween.py` from the project root to adjust oversized closed dammatan proposals. It uses the arc and damma outlines of 2:10:8 as reference, with separate matching for the two shapes. It only changes the review proposals. The baseline inventory and any saved answers remain unchanged. The matches still need visual checking.

## Similar verses (المتشابهات)

Run `node tools/similar.mjs --write` to rebuild dist/check/similar.json from the page text. It holds identical verses (same), certain pairs (sure) and pairs for the owner to judge (review). The owner reviews them at similar.html, stores decisions locally under muallim.similar.1 and pastes the exported JSON for merging. Answers are keyed by the verse pair, so they survive a rebuild.
