# Dependencies

PageLink's public site is plain HTML, CSS, and JavaScript. It does not use a package bundler, and the page does not load libraries from a CDN.

## Shipped in the site

### qrcode-generator

- Author: Kazuhiko Arase
- License: MIT
- Source: <https://github.com/kazuhikoarase/qrcode-generator/blob/master/js/dist/qrcode.js>
- File in this repo: `vendor/qrcode-generator.js`
- Retrieved: 2026-10-20
- Used for: the downloadable QR PNG on each page

The file's own header states the MIT license: <http://www.opensource.org/licenses/mit-license.php>

Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

"QR Code" is a registered trademark of Denso Wave Incorporated. PageLink uses it as the name of the open code format.

The CSV parser in `js/csv.js` is project code, not a third-party package.

## Used only to build the template and run tests

These are not loaded by the public page.

| Package | License | Why it is here |
|---|---|---|
| [exceljs](https://github.com/exceljs/exceljs) | MIT | Writes and reads the church and service `.xlsx` templates |
| [jsqr](https://github.com/cozmo/jsQR) | Apache-2.0 | Tests decode the QR PNG |
| [pngjs](https://github.com/pngjs/pngjs) | MIT | Tests read the QR PNG |

Install them with `npm install`. You do not need them to host the site.
