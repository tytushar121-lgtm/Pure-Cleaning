# Pure Cleaning Website

A responsive cleaning-service website for **Pure Cleaning**, built with
HTML, CSS and JavaScript. It includes a public homepage with a customer
enquiry form and a browser-based admin dashboard.

## Project files

Keep these files in the same project folder:

``` text
pure-cleaning/
├── public/
│   ├── index.html   # Public website and enquiry form
│   └── admin.html   # Admin dashboard (login protected)
├── lib/app.js       # Admin login API + page serving (shared)
├── api/index.js     # Vercel serverless entry point
├── server.js        # Local Node server (npm start)
├── vercel.json      # Vercel configuration
├── .env             # Admin email/password (not committed)
├── .env.example     # Template for .env
├── package.json
└── README.md        # Project documentation
```

## Features

### Public website (`index.html`)

-   Responsive desktop, tablet and mobile layout.
-   Pure Cleaning branding with a white and teal theme.
-   Cleaning services and service-rate tables.
-   Area/locality dropdown from Churchgate to Virar, plus Other.
-   Enquiry form for customer name, phone, email, service, date, area
    and details.
-   WhatsApp message pre-filled from the enquiry form.
-   Email option using the visitor's default email application.
-   Contact details, Google Maps search link and working hours.
-   Browser-local visitor and page-view counters.

### Admin dashboard (`admin.html`)

-   Summary cards for visitors, page views, enquiries, confirmed
    bookings, new enquiries, completed jobs, customer contacts and
    cancellations.
-   Booking table with reference ID, customer, service, preferred date
    and status.
-   Search by customer, phone, service or reference ID.
-   View enquiry details and update status.
-   Export enquiries as CSV.
-   Last 7-day or 14-day page-view chart.

## Requirements

-   A modern browser such as Chrome, Edge or Firefox.
-   Visual Studio Code or another code editor.
-   Internet connection for Google Fonts and Unsplash images.
-   Node.js 20.12 or newer. No npm packages need to be installed.

## Run locally

1.  Copy `.env.example` to `.env` and set the admin login:

    ``` text
    ADMIN_EMAIL=you@example.com
    ADMIN_PASSWORD=your-password
    PORT=3000
    ```

2.  Start the server from the project folder:

    ``` bash
    npm start
    ```

3.  Open the site at `http://localhost:3000/` and the dashboard at
    `http://localhost:3000/admin.html`. The dashboard shows a login
    popup until the email and password from `.env` are entered.

The login is checked on the server. The password never goes into the
HTML. A successful login sets an HttpOnly session cookie that lasts 8
hours, or until **Log out** is clicked. After 10 failed attempts from
one address, login is blocked for 15 minutes. Restarting the server
logs everyone out.

Live Server and opening the files directly will not work for the admin
page, because the login needs `server.js`.

## Configure business details

In `index.html`, find the `CONFIG` object near the bottom:

``` js
const CONFIG = {
  businessName: 'Pure Cleaning',
  whatsapp: '919082073992',
  phone: '+91 90820 73992',
  email: 'vy178382@gmail.com.com',
  address: 'Kandivali West, Mumbai, Maharashtra 400067',
  mapsLink: '',
  hours: 'Mon–Sat · 9:00 am – 8:00 pm'
};
```

Update and verify these values before publishing: - `whatsapp`: country
code and number, digits only. For India, begin with `91`; do not include
`+`, spaces or hyphens. - `phone`: customer-facing phone number. -
`email`: business email address. **The supplied value ends in
`.com.com`; correct it if that is not intentional.** - `address`:
address or service-area address displayed on the website. - `mapsLink`:
optional Google Maps share link. If empty, the website creates a Google
Maps search for the address. - `hours`: business working hours.

Confirm that the configured WhatsApp number is correct and controlled by
the business.

## How enquiries work

1.  A customer submits the form on `index.html`.
2.  JavaScript creates a reference ID in the format `PC-` followed by
    digits.
3.  The enquiry is saved in the browser's `localStorage`.
4.  WhatsApp opens with the enquiry pre-filled. The customer must press
    **Send**.
5.  The email button opens the visitor's default email application. The
    customer must send the email.
6.  The dashboard reads enquiries saved in that browser's local storage.

A reference ID identifies an enquiry; it does **not** mean the booking
is confirmed.

## Important limitations and security

This project is currently a **front-end demo**, not a production booking
system.

-   Enquiries are stored in browser `localStorage`, not in an online
    database.
-   The dashboard only reads data saved in the same browser profile and
    website origin. It will not automatically receive enquiries
    submitted from customers' phones or computers.
-   WhatsApp and email messages are not automatically imported into the
    dashboard.
-   Browser storage can be cleared, and locally stored data can be lost.
-   Visitor and page-view counts are browser-local demo measurements,
    not global website analytics.
-   `admin.html` has a login popup backed by `server.js`. Booking data
    still lives in browser `localStorage`, so the login controls access
    to the dashboard screen, not to the stored data itself.
-   Do not publish this dashboard with real customer information or
    treat it as a secure customer-management system.

### Before real business use

Implement a secure backend and database, administrator login,
server-side authorization and validation, protected customer records,
backups and appropriate privacy controls. Add an analytics service for
website-wide visitor statistics.

**Hiding the admin link or choosing an unusual page filename does not
secure the dashboard.**

## Deploy on Vercel

1.  Push this repository to GitHub.
2.  In Vercel, choose **Add New → Project** and import the repository.
3.  Set **Application Preset** to **Other**. Leave Root Directory as
    `./` and leave the build settings empty (`vercel.json` sets the
    output directory to `public`).
4.  Under **Environment Variables** add `ADMIN_EMAIL` and
    `ADMIN_PASSWORD`. Optionally add `SESSION_SECRET` (any long random
    string). Do not add `PORT`.
5.  Click **Deploy**. The admin dashboard is at `/admin`.

Changing an environment variable needs a redeploy to take effect.

## Deploy using GitHub Pages (no admin login)

1.  Create a GitHub repository.
2.  Upload `index.html`, `admin.html` and `README.md` to the repository
    root.
3.  Commit the files.
4.  Open the repository's **Settings → Pages**.
5.  Choose deployment from a branch, select your branch (usually `main`)
    and the root folder, then save.
6.  Wait for GitHub Pages to publish the site. Open the URL shown in the
    Pages settings.

The homepage will normally open at the published site URL. The dashboard
page will be at the same URL followed by `/admin.html`.

**Security warning:** Do not publicly host `admin.html` for real
customer records until authentication and server-side access control
have been implemented. Static HTML alone cannot provide secure admin
access.

## Customisation

-   Edit website text and service rates in `index.html`.
-   Edit colours, spacing and responsive layouts in the `<style>`
    section of each file.
-   Edit dashboard labels and behaviour in the JavaScript section of
    `admin.html`.
-   Keep these storage keys identical in both files:
    -   `pureCleaningBookingsV2`
    -   `pureCleaningAnalyticsV2`

If the keys differ between the files, the dashboard will not read the
homepage's saved data.

## Troubleshooting

**Dashboard shows zero enquiries** - Submit a test enquiry from the
public site in the same browser profile. - Open the dashboard using the
same domain, protocol and browser profile. - Check that local storage
has not been cleared. - Enquiries from another device are not
synchronised.

**WhatsApp does not open** - Verify `CONFIG.whatsapp` in `index.html`. -
Use country code plus digits only. - Allow pop-ups if the browser blocks
the new tab. - The customer must press Send in WhatsApp.

**Email does not open or the address is incorrect** - Verify
`CONFIG.email` and make sure a default email app is configured. - The
supplied value is `vy178382@gmail.com.com`; correct it if needed.

**Images or fonts do not load** - Check the internet connection. Images
load from Unsplash and fonts from Google Fonts.

## License

No license has been specified. Add a `LICENSE` file if you want to grant
others permission to reuse, modify or distribute this code.
