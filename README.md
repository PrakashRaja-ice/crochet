# Crochet Nurse by Akku — static site

Pure HTML, CSS and vanilla JavaScript. No build step, no dependencies.

## Files
- `index.html` — semantic structure (all pages/sections + modals)
- `styles.css` — all styling
- `app.js` — routing, product loading (products.json → localStorage), admin studio
- `products.json` — seed catalogue (edit this to change the starter products)
- `img/` — hero, craft and product placeholder images
- `favicon.ico`, `robots.txt`, `.nojekyll`

## Host on GitHub Pages
1. Create a repository and upload the **contents of this folder** to the repo root
   (so `index.html` sits at the top level).
2. Repo → Settings → Pages → Source: **Deploy from a branch** → branch `main`, folder `/ (root)`.
3. Save. The site goes live at `https://<user>.github.io/<repo>/`.

All asset paths are relative, so it also works from a sub-folder or opened
directly from disk (`file://`).

## Admin
Click **Admin login** and use the studio credentials to add, edit (name, price
in Rs., category, details), upload photos, feature or delete products. Logged
out, visitors only see the read-only customer view.
Note: the check runs in the browser, so it gates the UI only — it is not a
secure server-side login.
