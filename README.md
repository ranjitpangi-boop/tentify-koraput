# Tentify Koraput

**Tentify Koraput** is an interactive, responsive web experience for discovering and booking curated eco-camping and glamping stays across the Eastern Ghats of Koraput, Odisha—from Deomali Peak and Putsil Cloud Valley to Upper Kolab Reservoir, Duduma Falls, and Talamali's pine-and-coffee ridges.

## Project Structure

```text
tentify-koraput/
├── index.html          # Main landing page, sections, booking form & modal markup
├── README.md           # Project overview and local preview instructions
├── assets/
│   └── logo.svg        # Geometric tent, Eastern Ghats mountain & starlight emblem
├── css/
│   └── styles.css      # "Eastern Ghats Mist & Campfire Ember" theme & responsive layout
└── js/
    ├── data.js         # Authentic Koraput data exposed via window.TENTIFY_DATA
    └── app.js          # Interactive filtering, modals, seasonal tabs, estimator & FAQ logic
```

## Key Features

- **Atmospheric Hero & Quick Camp Finder**: Filter campsites by terrain or guest count directly from the hero.
- **Curated Campsites Grid**: Browse 6 Koraput campsites across *Ridge & Peaks*, *Lakeside*, *Cloud Valley*, and *Waterfalls* with custom gradient artwork, elevation badges, highlights, and a **View Itinerary** modal.
- **Koraput Experiences**: Stargazing & astrophotography, Tribal Haat & coffee walks, sunrise ridge treks, and lakeside kayaking.
- **Seasonal Guide**: Interactive tabs for *Winter Mist (Oct–Feb)*, *Summer Breeze (Mar–May)*, and *Monsoon Greens (Jun–Sep)*.
- **Live Booking & Price Estimator**: Select campsite, check-in/check-out dates, guest count, tent tier (*Alpine Dome*, *A-Frame Cabin*, *Luxury Star Glamp*), and add-ons with instant INR breakdown and a generated `TK-XXXX` booking reference.
- **Guest Stories & FAQ Accordion**: Real-world travel logistics (reaching Koraput from Bhubaneswar/Visakhapatnam, safety, meals, network, and packing).

## How to Preview Locally

Because this is a static HTML/CSS/JS site with no build step required, you can serve it with any local HTTP server:

### Option 1: Python
```bash
cd e:\anty\tentify-koraput
python -m http.server 8080
```
Then open [http://localhost:8080](http://localhost:8080) in your browser.

## Enabling Admin Booking Notifications (Web3Forms + WhatsApp)

1. Open `js/app.js` and locate `BOOKING_CONFIG` at the top of the file.
2. **Email Alerts (Web3Forms):** Go to [https://web3forms.com/](https://web3forms.com/), enter your admin email to get a free access key, and replace `YOUR_WEB3FORMS_ACCESS_KEY`.
3. **WhatsApp Confirmation:** Replace `adminWhatsAppNumber` (`"919876543210"`) with your coordinator's WhatsApp number (country code + digits only, no `+`).
4. Bookings are also saved locally in `localStorage` under `tentify_koraput_bookings` as a browser fallback.

### Option 2: Node.js (`npx serve`)
```bash
cd e:\anty\tentify-koraput
npx serve -l 8080 .
```
Then open [http://localhost:8080](http://localhost:8080) in your browser.

## Enabling Admin Booking Notifications (Web3Forms + WhatsApp)

1. Open `js/app.js` and locate `BOOKING_CONFIG` at the top of the file.
2. **Email Alerts (Web3Forms):** Go to [https://web3forms.com/](https://web3forms.com/), enter your admin email to get a free access key, and replace `YOUR_WEB3FORMS_ACCESS_KEY`.
3. **WhatsApp Confirmation:** Replace `adminWhatsAppNumber` (`"919876543210"`) with your coordinator's WhatsApp number (country code + digits only, no `+`).
4. Bookings are also saved locally in `localStorage` under `tentify_koraput_bookings` as a browser fallback.
