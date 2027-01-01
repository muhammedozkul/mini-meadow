**English** · [Türkçe](README.tr.md)

# Mini Meadow — kids' clothing store (learning project)

The website of an imaginary shop selling baby and kids' clothes. No real sales are made; it runs only on your computer.

## Running it
- Double-click `Mini Meadow.command`: the server starts and http://127.0.0.1:8772 opens in the browser.
- Or from the terminal: `python3 sunucu.py` (Ctrl+C to stop).
- No extra packages needed, only Python 3.

## Features
- **Store** (`/`): the clothes hang on a washing line in a meadow and sway in the wind; day and night themes.
  Category, age, size and gender filters, search, sorting, favorites, "goes well with" suggestions, shareable product links.
- **Height ruler:** set the child's height and the daisy grows to it; shows the matching size and the products in stock in that size.
- **Cart:** saved in the browser; free-shipping progress bar, coupon codes (example: `PAPATYA10`), undo after removing an item.
- **Ordering:** The customer enters their name and address. The server checks prices and stock itself, assigns an order number
  and opens WhatsApp with a ready-made message. The order shows up in the panel as "New".
  Customers follow the order status under "Siparişlerim" (My orders), only from the browser they ordered with.
- **Admin panel** (`/yonetim`): password protected. Overview, orders (changing status: Confirmed → stock goes down, Cancelled → stock comes back),
  add/edit/hide/delete products (drawing + color + pattern, or a photo), sizes/stock, categories, coupons, order search and Excel (CSV) export, store settings, password change.

## Data (no database)
As in Zarif Çiçekçilik, all data lives in plain JSON files:

| File | Contents | In git? |
|---|---|---|
| `veri/urunler.json` | products, prices, sizes and stock | yes |
| `veri/kategoriler.json` | categories (and their order) | yes |
| `veri/ayarlar.json` | store name, announcement, WhatsApp number, shipping | yes |
| `veri/kuponlar.json` | discount coupons | yes |
| `veri/siparisler.json` | incoming orders (customer name/address) | no |
| `veri/gorseller/` | photos uploaded from the panel | yes |
| `.env` | `YONETIM_SIFRE=...` panel password | no |

- The files can also be edited by hand; the server re-reads them on every request. If the JSON breaks, the panel tells you which line.
- Writes go to a temporary file first and then replace the original; if a write is interrupted, the old file stays intact.
- If `.env` doesn't exist on first launch, the panel asks you to set a password and writes the file itself. If you forget the password, change the line in `.env`.

## Code layout
| File | What it does |
|---|---|
| `sunucu.py` | serves the pages and the API; calculates prices, stock and coupons itself |
| `public/cizimler.js` | 12 garment drawings and 7 patterns |
| `public/sahne.js` | washing line, wind, flowers, height ruler |
| `public/magaza.js` / `public/yonetim.js` | store / admin panel behavior |
| `public/ortak.js`, `public/ortak.css` | helpers, colors and buttons shared by both |
| `test_sunucu.py` | server tests: `python3 test_sunucu.py` (runs in a temporary folder, never touches real data) |

## Security notes
- The server listens only on `127.0.0.1`; other devices on the same network can't reach it.
- The panel session is kept in an `HttpOnly; SameSite=Strict` cookie for 8 hours. After 5 wrong passwords in 5 minutes, login is locked.
- Every request that changes data requires the `X-Mini-Meadow: 1` header and the same origin (blocks requests from other sites).
- Photos are resized to 800x800 in the browser; the server checks from the file's bytes that it really is a JPG/PNG/WEBP.

## Copyright
Product images are the site's own SVG drawings (`public/cizimler.js`). Fonts come from Google Fonts (Cherry Bomb One, Figtree; open licenses).
Only upload photos you took yourself or have the right to use.
