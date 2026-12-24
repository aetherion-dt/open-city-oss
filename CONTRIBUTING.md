# Contributing

Run `npm ci`, `npm run build` and `npm test` before proposing a change. Include a reproducible view, date and expected result for geometry or solar fixes. For visual changes, use the same viewport and camera for both screenshots.

For local analysis changes, run `tools/test_pose.py`, `tools/test_studio.py` and `tools/test_bim.py` with the Python environment described in the README. The last two need the local studio. The optional browser checks in `tools/test_ui.py` and `tools/test_regions.py` use Playwright and Chromium Headless Shell on macOS. The regional test supplies its own map response. Run `tools/test_alignment.py` against the studio to check [photo alignment](docs/alignment.md), manual picks and JSON downloads.

Use synthetic or redistributable examples. Document the origin, licence and transformations of new assets. Keep personal images, client models, credentials and generated builds out of version control.

Run `tools/test_language.py` against the local studio for English and Korean controls at desktop and phone sizes. Set `STUDIO_URL` to test another build. This check opens the online map.

After adding or changing a text, run `tools/test_tongues.py`. It opens the guides, the policy lab and the map in Korean, English and Japanese and lists every word left in another language. After changing one of the five guides, run `tools/test_guides.py`. It checks on four screen sizes that the task comes first and that the panel and its buttons stay in place. Both take a language such as `ja` to run a part, and the second one a size such as `390x844`. If the opening view of Downtown Dubai changes, renew the picture shown while it loads with `tools/home_still.py`.

Run `tools/test_places.py` and `tools/test_report.py` with Playwright to check search, saved views and the A4 reports. The second script writes Korean and English samples under `output/pdf/`. The offline import in `tools/test_regions.py` also checks a saved proposal after clearing the tab's temporary map.

For changes to [multi-view projection](docs/multiview.md), check overlapping, repeated and disconnected inputs with `tools/test_views_api.py`. Run `tools/test_multiview.py` to exercise the camera path, attribution controls, mobile layout and report. The browser check uses the local studio by default.

When reporting an issue, include the browser, operating system, steps and a public sample where possible. Remove identifying details from screenshots. Review exported map IDs and coordinates before attaching them. Keep credentials, personal photographs and confidential models out of issues and pull requests.
