# Football Ace 1.0 — Prototype

Mobile-first Thai football analysis and prediction app prototype.

## Run locally
Open `index.html` in a modern browser. No build step or paid API is required.

## Prototype features
- Home dashboard and main navigation
- Football fixtures database with local add/search/result update
- Demonstration prediction calculator (not a real trained model)
- Prediction history stored in browser Local Storage
- In-app notification center with unread count and read controls

## Important limitations
- Match data is sample data; no live scores or external data provider is connected.
- Push notifications are not implemented in this prototype.
- Local Storage is device/browser-specific. Clearing browser data may erase saved records.
- Prediction percentages are illustrative demo calculations, not betting advice or validated forecasts.

## Deploy
The repository includes a GitHub Actions workflow for GitHub Pages. Enable Pages with **GitHub Actions** as the build and deployment source in repository Settings if it is not already enabled.
