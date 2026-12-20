# Panko Roadways

Panko Roadways is a responsive intercity coach booking experience with an interactive 3D-style coach showroom, route and date search, seat selection, fare breakdown, and printable booking confirmation. The full-stack project was created by **Dipanko Misra**.

**Live demo:** [panko-roadways.onrender.com](https://panko-roadways.onrender.com)

> This is a commercial-style demonstration project. Bookings are stored locally for demonstration, and the payment option does not process a real payment.

## Features

- Responsive booking flow for desktop, tablet, and mobile layouts.
- Custom coach showroom with a detailed illustrated coach, route cards, and pointer/keyboard controls.
- Five coach options, five routes, travel dates, boarding and drop points, and seat availability.
- Passenger details, optional travel add-ons, fare summary, and demo payment choice.
- Booking API with server-side validation, a PNR lookup, and a confirmation ticket with print and calendar actions.
- Creator profile and contact links in the site footer.

## Start the project

Requirements: Node.js 18 or newer.

```bash
npm start
```

Then open [http://localhost:3000](http://localhost:3000). The app uses Node's built-in modules and does not need a package installation step.

Set the `PORT` environment variable to use a different port.

## Deploy on Render

This repository includes a Render Blueprint in [`render.yaml`](render.yaml). In Render, choose **New → Blueprint**, connect this repository, and deploy the `panko-roadways` web service. The Blueprint uses `npm install`, `npm start`, and `/api/health` for its health check.

The included Blueprint uses Render's free web service for a public demo. Free services can spin down after 15 minutes without traffic, and their local files are ephemeral, so bookings saved in `data/bookings.json` will not persist across restarts or spin-downs. Do not use this deployment for real passenger bookings or payments.

When deploying through a public repository URL, Render does not automatically deploy future commits. Connect the repository through Render's GitHub integration if you want automatic deploys.

## How it is built

| Part | Implementation |
| --- | --- |
| Front end | HTML, CSS, and browser JavaScript |
| Coach showroom | Custom canvas illustration and interaction |
| Back end | Node.js HTTP server and JSON API |
| Demo storage | Local JSON file at `data/bookings.json` |
| Runtime | Node.js 18+ |

The browser requests route and seat data from the server. When a booking is submitted, the server validates the booking and records it in the local JSON store. The app creates a PNR and can retrieve the saved confirmation by PNR.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check that the server is running |
| `GET` | `/api/catalog` | Return coaches and routes |
| `GET` | `/api/trips?route=blr-goa&coach=moonliner&date=YYYY-MM-DD` | Return trip and seat information |
| `POST` | `/api/bookings` | Validate and save a demo booking |
| `GET` | `/api/bookings/:pnr` | Retrieve a booking confirmation |

## Project files

```text
.
├── ABOUT.md       Creator profile and project story
├── LICENSE        MIT License for this project
├── catalog.js     Coach and route data
├── server.js      HTTP server and booking API
└── public/
    ├── app.js      Booking flow and interface behavior
    ├── index.html  Page structure
    └── styles.css  Responsive styling
```

## Production path

This repository is a working demonstration. Before using it for live commercial bookings, connect a production database, payment provider, authentication and operational tooling; add booking concurrency protection and security controls; and deploy it behind HTTPS. The current payment choice is illustrative and does not charge a card, UPI account, or bank account.

## Creator

Created and maintained by **Dipanko Misra**.

- [Portfolio](https://alpha231001002001.github.io/JS-Projects/dipanko-portfolio/)
- [GitHub](https://github.com/Alpha231001002001)
- [LinkedIn](https://www.linkedin.com/in/dipanko-misra-a06257354)
- Email: [misradipanko@gmail.com](mailto:misradipanko@gmail.com)
- Phone: [+91 82407 53063](tel:+918240753063)

Read more in [ABOUT.md](ABOUT.md).

## License

Released under the MIT License. See [LICENSE](LICENSE) for the terms. Copyright © 2026 Dipanko Misra.

