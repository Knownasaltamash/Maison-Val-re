# Maison Valère

A responsive portfolio for a fictional Geneva design studio. The titles, locations and stories are illustrative. See [Sources.md](Sources.md) for credits. Confirm publication rights or replace the reference photographs before launch.

## Open the site

Extract the ZIP and open index.html in a browser. Keep index.html, main.js, style.css, fonts/ and assets/ together. You can also serve the folder using any static web server. There is no build step.

For separate downloads, extract both ZIPs into the same folder. The site also checks for a sibling assets-only/assets/ folder when you open code-fonts/index.html.

## Explore

- The cover and project photos change every five seconds. Select a line on the cover or a thumbnail inside a project to jump to that photo. Select the current one to pause or resume. You can also swipe or press the left and right keys.
- A Portrait of Geneva plays silently on a loop between the studio and projects. It stays inline and uses a still when reduced motion or data saving is enabled.
- The galleries pause offscreen, in a background tab and behind other dialogs. With reduced motion enabled, photos change manually.
- From a project, Book Now adds the project's name to your request. From a service, it selects that service. Edit or remove these details before sending.
- The booking form checks your details and prepares a request for a preferred date and time in Geneva. Review, edit, copy or open the request in an email app. A request needs confirmation from the studio. This frontend has no live calendar, data storage or automatic sending.
- Get in touch creates a separate general enquiry. Both forms leave the recipient blank until you set studioEmail at the top of main.js.

## Edit

Update page copy, service names, form choices, project covers and credits in index.html. Keep service headings and form options in sync. The cases array in main.js holds the projects in gallery order. Change the gallery delay in main.js to adjust the interval. The colour and font definitions are at the top of style.css.
