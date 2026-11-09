# Automatic DWService setup guide

The public PDF always lives at `/support/dwservice-windows-automatic.pdf`.
Replace its contents at that address when updating the guide. The separate
manual guide keeps `/support/dwservice-windows.pdf`. Neither filename includes
an application version, date, or generated identifier.

The English guide has two pages. Page 1 shows **About > Support > 2. Install
automatically** in Publisher. Page 2 explains the Windows administrator prompt,
waiting for the completion message, and contacting Support. It links to the
manual guide's access controls on page 17.

The Publisher PNGs were captured from the updated v4.0.106 repository UI in
Chromium at 1440 x 1250 CSS pixels and device scale factor 2. They show the normal
idle state with sample account/workspace data; no remote agent was installed
during capture. The navigation crop is `#nav-item-about`, and the installation
options crop is `#about-support-options`. Screenshots are English, with the
application's light theme and normal Bootstrap icon font. `sources.json` records
their hashes and the button bounds in image pixels. Refresh both captures and
the manifest when these controls move or their wording changes.

Page 2 reuses the original Windows permission screenshot from
`../dwservice-windows/screenshots/06.png`. All screenshots are embedded unchanged.
Numbered highlights are PDF vector overlays. The generator reuses the manual
guide's fonts, colors, header, footer, annotation helpers and page size without
modifying that guide or its source images.

Generate with Python, ReportLab, Pillow and pypdf:

```sh
python scripts/generate-dwservice-automatic-guide.py
pdftoppm -r 144 -png output/pdf/dwservice-windows-automatic.pdf tmp/pdfs/dwservice-automatic/page
```

Inspect both rendered pages, then copy the approved PDF to
`support/dwservice-windows-automatic.pdf`. Keep the two-page count on the website's
documentation page and both app links synchronized. Only `support/` is public;
these source screenshots, the manifest and generator are outside the site's
public allowlist. Publish from committed website files so unrelated local work
cannot enter this documentation update.
