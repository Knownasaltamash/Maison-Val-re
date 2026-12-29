'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 670px)');
const header = $('.site-header');
const hero = $('.hero');
const cinema = $('#cinema');
const reel = $('.reel', cinema);
const slides = $$('.slide');
const cursor = $('#cursor');
const caseView = $('#project-view');
const projects = $$('.project');
const contactForm = $('#contact-form');
const bookingForm = $('#booking-form');
const review = $('#booking-review');
const studioEmail = ''; // Set the studio inbox here when it is available.
$('#year').textContent = new Date().getFullYear();

// The portable edition supplies the same filenames as in-memory URLs.
let mediaFolder = 'assets/';
const mediaUrl = file => window.maisonMedia?.[file] ?? mediaFolder + file;

// ZIP utilities often extract code-fonts and assets-only into sibling folders.
// Try those layouts only if the opening photograph failed to load.
async function findMediaFolder() {
  const first = $('.slide img').getAttribute('src');
  if (!first?.startsWith('assets/')) return;
  for (const folder of ['../assets-only/assets/', 'assets-only/assets/', './', '../assets/', '../assets-only/']) {
    const probe = new Image();
    probe.src = folder + first.slice('assets/'.length);
    try { await probe.decode(); } catch { continue; }
    mediaFolder = folder;
    for (const attr of ['src', 'poster', 'href']) {
      for (const node of $$('[' + attr + '^="assets/"]')) {
        const file = node.getAttribute(attr).slice('assets/'.length);
        node.setAttribute(attr, mediaUrl(file));
      }
    }
    syncReel();
    return;
  }
}
if (!window.maisonMedia) {
  const first = $('.slide img');
  if (!first.complete) first.addEventListener('error', findMediaFolder, {once:true});
  else if (!first.naturalWidth) findMediaFolder();
}

// Photo selection, gestures and timed fades share one controller per gallery.
function gallery(root, thumbnails = false) {
  const controls = $('.photo-steps', root);
  const delay = 5000;
  controls.style.setProperty('--interval', delay + 'ms');
  let images = [], buttons = [], selected = 0;
  let visible = false, paused = false, timer, origin;

  function schedule() {
    clearTimeout(timer);
    const available = thumbnails ? caseView.open : !$('dialog[open]');
    const running = visible && available && !paused && !reduced.matches && !document.hidden && images.length > 1;
    controls.classList.toggle('running', running);
    if (running) timer = setTimeout(() => select(selected + 1), delay);
  }

  function select(index) {
    if (!images.length) return;
    selected = (index + images.length) % images.length;
    images.forEach((image, i) => {
      const active = selected === i;
      image.classList.toggle('current', active);
      image.setAttribute('aria-hidden', String(!active));
      const button = buttons[i];
      button.setAttribute('aria-current', String(active));
      const action = active && !reduced.matches ? (paused ? 'Resume slideshow' : 'Pause slideshow') : 'Show photo';
      button.setAttribute('aria-label', action + ' ' + (i + 1) + ' of ' + images.length + ', ' + button.dataset.description);
      button.title = active && !reduced.matches ? action : button.dataset.description;
    });
    schedule();
  }

  function reset(items) {
    images = items;
    paused = false;
    buttons = images.map((item, index) => {
      const picture = thumbnails ? item : $('img', item);
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.description = picture.alt;
      if (thumbnails) {
        const thumb = new Image();
        thumb.alt = '';
        thumb.src = picture.getAttribute('src');
        button.append(thumb);
      }
      button.addEventListener('click', () => {
        if (selected === index && !reduced.matches) paused = !paused;
        select(index);
      });
      return button;
    });
    controls.replaceChildren(...buttons);
    select(0);
  }

  root.addEventListener('touchstart', event => {
    origin = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  root.addEventListener('touchend', event => {
    if (!origin || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - origin.clientX;
    const dy = event.changedTouches[0].clientY - origin.clientY;
    if (Math.abs(dx) > Math.max(42, 1.5 * Math.abs(dy))) select(selected + (dx < 0 ? 1 : -1));
    origin = null;
  }, {passive:true});

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .25;
    schedule();
  }, {threshold:[0,.25]}).observe(root);
  reduced.addEventListener('change', () => select(selected));
  document.addEventListener('visibilitychange', schedule);
  return {reset, schedule, step:delta => select(selected + delta)};
}
const coverGallery = gallery(hero);
const projectGallery = gallery($('.case-gallery'), true);
coverGallery.reset(slides);

// Play the silent film inline only while visible. Keep the still if autoplay is unavailable.
let cinemaVisible = false;
function syncReel() {
  if (!cinemaVisible || reduced.matches || navigator.connection?.saveData || document.hidden || $('dialog[open]')) {
    reel.pause();
    return;
  }
  reel.muted = true;
  reel.play().catch(() => {});
}
new IntersectionObserver(([entry]) => {
  cinemaVisible = entry.isIntersecting;
  syncReel();
}).observe(cinema);
document.addEventListener('visibilitychange', syncReel);
reduced.addEventListener('change', syncReel);

function syncMedia() {
  coverGallery.schedule();
  projectGallery.schedule();
  syncReel();
}
document.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest('input,textarea,select,[contenteditable]')) return;
  const delta = event.key === 'ArrowLeft' ? -1 : 1;
  if (caseView.open) projectGallery.step(delta);
  else if (!$('dialog[open]') && scrollY < hero.offsetHeight * .7) coverGallery.step(delta);
});

// Native dialogs handle focus trapping and Escape.
function openDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog.open) return;
  $('dialog[open]')?.close();
  cursor.classList.remove('visible');
  dialog.showModal();
  dialog.scrollTop = 0;
  syncMedia();
}
$$('[data-show]').forEach(button => button.addEventListener('click', () => openDialog(button.dataset.show)));
$$('dialog').forEach(dialog => {
  $('.close', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
$$('dialog').forEach(dialog => dialog.addEventListener('close', syncMedia));
$$('#menu a').forEach(link => link.addEventListener('click', () => $('#menu').close()));
matchMedia('(max-width: 820px)').addEventListener('change', event => {
  if (!event.matches) $('#menu').close();
});

// The project anchors double as direct links to the four case studies.
const cases = [
  {
    story:'Two low chairs turn a passage beside the stairs into a place to sit. Curved timber, pleated linen and a single arc of black steel frame the view into the garden. Upstairs, the same green follows you into the bath.',
    photos:[
      ['04-garden-entrance.jpg','The courtyard entrance beneath a mature tree'],
      ['05-woven-pendant.jpg','A woven pendant above the kitchen table'],
      ['09-walnut-and-marble.jpg','Walnut arch and veined marble behind the bar'],
      ['06-the-garden-bath.jpg','A sunlit bath surrounded by greenery'],
      ['07-under-the-canopy.jpg','Outdoor seating in the shade of the garden canopy']
    ]
  },
  {
    story:'A length of rust velvet set the palette for this lakeside apartment. We drew olive and walnut tones from the owner’s collection of mid-century furniture, carrying them from the salon into the quieter rooms beyond.',
    photos:[['oak-table.webp','The dining table seen through a painted doorway'],['10-olive-linen.webp','Olive bedding and a walnut bedside table']]
  },
  {
    story:'The old parquet was the starting point. Its honey tones led us to limewashed walls, a hand-painted landscape and a set of slender oak pieces that leave the original floor in view.',
    photos:[['08-morning-light.webp','Morning light falling on parquet and an oak desk'],['limewash.webp','Textured walls and a green bedside lamp']]
  },
  {
    story:'The garden sets the pace in this house above the lake. Deep window seats look out beneath the trees. Pale upholstery and softly curved furniture bring the changing light into the main salon.',
    photos:[['villa-3.5.webp','Glass garden room with cream upholstery'],['villa-10.5.webp','The main salon with pale curved armchairs'],['villa-2.5.webp','The garden in summer']]
  }
];
function viewCase(index) {
  const link = projects[index];
  const cover = $('img',link);
  const info = cases[index];
  const title = $('h3',link).textContent;
  document.title = title + ' — Maison Valère';
  $('#case-title').textContent = title;
  $('#case-place').textContent = $('.caption span',link).textContent;
  $('#case-story').textContent = info.story;
  const additional = info.photos.map(([file, alt]) => [mediaUrl(file), alt]);
  const casePhotos = [[cover.getAttribute('src'), cover.alt], ...additional].map(([src,alt]) => {
    const photo = new Image();
    photo.src = src;
    photo.alt = alt;
    return photo;
  });
  $('.case-images').replaceChildren(...casePhotos);
  projectGallery.reset(casePhotos);
  openDialog(caseView.id);
  caseView.scrollTop = 0;
}
function route() {
  const index = projects.findIndex(link => link.hash === location.hash);
  if (index !== -1) viewCase(index);
  else if (caseView.open) caseView.close();
}
// Some local-file viewers restrict the History API but allow fragment links.
function setProjectLink(hash, replace = false) {
  try {
    if (replace) history.replaceState(null, '', hash);
    else history.pushState({portfolio:true}, '', hash);
  } catch {
    if (replace) location.replace(hash);
    else location.hash = hash;
    return; // hashchange will run route().
  }
  route();
}
projects.forEach(link => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  setProjectLink(link.hash);
}));
$('.case-book').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  editBooking();
  $('#reference-name').textContent = $('#case-title').textContent;
  $('.booking-reference').hidden = false;
  setProjectLink('#booking', true);
  if (caseView.open) caseView.close();
  $('#booking').focus({preventScroll:true});
  $('#booking').scrollIntoView();
});
const homeTitle = document.title;
caseView.addEventListener('close', () => {
  document.title = homeTitle;
  if (!location.hash.startsWith('#project/')) return;
  if (history.state?.portfolio) history.back();
  else {
    setProjectLink('#projects', true);
    $('#projects').scrollIntoView({behavior:'instant'});
  }
});
window.addEventListener('hashchange', route);
route();

// Editorial layout and service details
const collection = $('#collection');
$$('[data-layout]').forEach(choice => choice.addEventListener('click', () => {
  if (collection.dataset.view === choice.dataset.layout) return;
  collection.dataset.view = choice.dataset.layout;
  $$('[data-layout]').forEach(item => item.setAttribute('aria-pressed', item === choice));
  projects.forEach(card => card.classList.remove('pending'));
  if (!reduced.matches) collection.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}], {duration:550,easing:'ease-out'});
  requestMotion();
}));
const serviceOptions = $$('.service-picker button');
serviceOptions.forEach((button, index) => button.addEventListener('click', () => {
  serviceOptions.forEach(item => {
    item.setAttribute('aria-pressed', String(item === button));
    document.getElementById(item.getAttribute('aria-controls')).hidden = item !== button;
  });
  $$('.service-scenes img').forEach((image, i) => image.classList.toggle('active', i === index));
}));
$('.service-book').addEventListener('click', () => {
  editBooking();
  bookingForm.elements.service.value = $('.service-detail:not([hidden]) h3').textContent;
});

// Drafts stay on this device until the visitor explicitly opens their mail app or copies the text.
function emailLink(subject, body) {
  return 'mailto:' + studioEmail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
$('#recipient-note').hidden = $('#booking-recipient').hidden = Boolean(studioEmail);
const draft = $('#draft');
contactForm.elements.message.addEventListener('input', event => event.target.setCustomValidity(''));
contactForm.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(contactForm));
  const message = data.message.trim();
  if (!message) {
    contactForm.elements.message.setCustomValidity('Please tell us a little about your project.');
    contactForm.reportValidity();
    return;
  }
  const subject = data.service + ' — ' + data.name.trim();
  const body = message + '\n\n' + data.name.trim() + '\n' + data.email;
  $('#draft-text').textContent = subject + '\n\n' + body;
  $('#send-email').href = emailLink(subject, body);
  $('#copy-status').textContent = '';
  contactForm.hidden = true;
  draft.hidden = false;
  $('#send-email').focus();
  $('#inquiry').scrollTop = 0;
});
$('#edit').addEventListener('click', () => {
  draft.hidden = true;
  contactForm.hidden = false;
  contactForm.elements.name.focus();
});
function enableCopy(button, text, status) {
  $(button).addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($(text).textContent);
      $(status).textContent = 'Copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents($(text));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      $(status).textContent = 'Text selected. Use your device’s Copy command.';
    }
  });
}
enableCopy('#copy', '#draft-text', '#copy-status');
enableCopy('#copy-request', '#request-text', '#request-status');

const preferredDate = bookingForm.elements.date;
function updateMinimumDate() {
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Zurich'}).format(new Date());
  preferredDate.min = today;
}
updateMinimumDate();
preferredDate.addEventListener('focus', updateMinimumDate);
function editBooking() {
  review.hidden = true;
  bookingForm.hidden = false;
}
$('#clear-reference').addEventListener('click', () => {
  $('#reference-name').textContent = '';
  $('.booking-reference').hidden = true;
  bookingForm.elements.name.focus();
});
$('#edit-request').addEventListener('click', () => {
  editBooking();
  bookingForm.elements.name.focus();
});
bookingForm.addEventListener('submit', event => {
  event.preventDefault();
  updateMinimumDate();
  if (!bookingForm.reportValidity()) return;
  const request = Object.fromEntries(new FormData(bookingForm));
  const when = preferredDate.valueAsDate.toLocaleDateString('en-GB', {
    dateStyle:'long', timeZone:'UTC'
  });
  const reference = $('#reference-name').textContent;
  const subject = 'Consultation request — ' + request.service;
  const details = [
    request.name.trim() + '\n' + request.email,
    when + ' · ' + request.time + ' (Geneva time)',
    reference && 'Inspired by ' + reference,
    request.message.trim()
  ].filter(Boolean).join('\n\n');
  $('#request-text').textContent = subject + '\n\n' + details;
  $('#request-mail').href = emailLink(subject, details);
  $('#request-status').textContent = '';
  bookingForm.hidden = true;
  review.hidden = false;
  $('h3', review).focus({preventScroll:true});
  review.scrollIntoView({block:'nearest'});
});

// Animate only elements near the viewport. Static content stays visible without JS.
const reveals = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.remove('pending');
      reveals.unobserve(entry.target);
    }
  }
}, { rootMargin:'0px 0px -5% 0px' });
if (!reduced.matches) $$('.reveal').forEach(target => {
  if (target.getBoundingClientRect().top > innerHeight) {
    target.classList.add('pending');
    reveals.observe(target);
  }
});

const vignetteImages = $$('.vignettes img');
const covers = $$('.project-photo img');
const studio = $('.studio');
const heroTitle = $('.hero-content');
const heroPhotos = $('.slides');
let previousY = scrollY;
let motionQueued = false;
function renderMotion() {
  motionQueued = false;
  const y = Math.max(0,scrollY);
  const vh = innerHeight;
  const height = hero.offsetHeight;
  const floating = y > height * .9;
  header.classList.toggle('floating', floating);
  if (!floating) header.classList.remove('shown');
  else if (Math.abs(y - previousY) > 4) header.classList.toggle('shown', y < previousY);
  if (Math.abs(y - previousY) > 4) previousY = y;
  if (reduced.matches) return;
  if (y <= height) {
    const left = clamp(y / height);
    heroPhotos.style.setProperty('--image-y', y * .15 + 'px');
    heroTitle.style.setProperty('--text-y', y * .55 + 'px');
    heroTitle.style.setProperty('--blur', clamp(left * 2) * 9 + 'px');
    heroTitle.style.setProperty('--opacity', clamp(1 - left * 1.8));
  }
  const section = studio.getBoundingClientRect();
  if (section.top < vh && section.bottom > 0) {
    const progress = clamp((vh * .5 - section.top) / section.height);
    const movement = (.5 - progress) * vh;
    vignetteImages.forEach((image,index) => {
      const distance = (compact.matches ? .14 : .78) * [1.1,.75,.72,1.25][index];
      const scale = 1 - Math.abs(progress - .5) * .34;
      image.style.transform = 'translateY(' + movement * distance + 'px) scale(' + scale + ')';
    });
  }
  const film = cinema.getBoundingClientRect();
  if (film.bottom > 0 && film.top < vh) {
    const offset = (film.top + film.height / 2 - vh / 2) / (vh + film.height);
    cinema.style.setProperty('--pan', (-offset * (compact.matches ? 10 : 22)) + 'vw');
    cinema.style.setProperty('--reel-y', -offset * 7 + '%');
  }
  for (const cover of covers) {
    const box = cover.parentElement.getBoundingClientRect();
    if (box.bottom < 0 || box.top > vh) continue;
    const offset = (box.top + box.height / 2 - vh / 2) / (vh + box.height);
    cover.style.setProperty('--parallax', (-offset * 8) + '%');
  }
}
function requestMotion() {
  if (!motionQueued) {
    motionQueued = true;
    requestAnimationFrame(renderMotion);
  }
}
window.addEventListener('scroll', requestMotion, {passive:true});
window.addEventListener('resize',requestMotion);
header.addEventListener('focusin', () => {
  if (header.classList.contains('floating') && header.querySelector(':focus-visible')) header.classList.add('shown');
});
reduced.addEventListener('change', () => {
  [cinema,heroTitle,heroPhotos,...vignetteImages,...covers].forEach(element => element.removeAttribute('style'));
  requestMotion();
});
renderMotion();

// The follower coasts to a stop after the pointer. Project covers use the larger View state.
const pointer = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
let targetX = 0, targetY = 0, cursorX = 0, cursorY = 0, following = false;
function follow() {
  cursorX += (targetX - cursorX) * .17;
  cursorY += (targetY - cursorY) * .17;
  cursor.style.transform = 'translate3d(' + cursorX + 'px,' + cursorY + 'px,0)';
  following = Math.abs(targetX - cursorX) + Math.abs(targetY - cursorY) > .12;
  if (following) requestAnimationFrame(follow);
}
function hidePointer() {
  cursor.classList.remove('visible');
  document.body.classList.remove('cursor-on');
}
function updatePointer(target) {
  cursor.classList.toggle('over-control', !!target.closest('button,a'));
  cursor.classList.toggle('over-photo', !!target.closest('.project-photo'));
  cursor.classList.toggle('dark', !!target.closest('.studio,.projects,.booking,footer,header.floating'));
}
document.addEventListener('pointermove', event => {
  if (!pointer.matches || event.pointerType !== 'mouse' || event.target.closest('dialog, input, textarea, select')) return hidePointer();
  targetX = event.clientX;
  targetY = event.clientY;
  if (!cursor.classList.contains('visible')) {
    cursorX = targetX;
    cursorY = targetY;
    cursor.classList.add('visible');
    document.body.classList.add('cursor-on');
  }
  updatePointer(event.target);
  if (!following) follow();
}, {passive:true});
document.addEventListener('pointerover', event => {
  if (cursor.classList.contains('visible')) updatePointer(event.target);
});
document.documentElement.addEventListener('pointerleave', hidePointer);
window.addEventListener('blur', hidePointer);
pointer.addEventListener('change', hidePointer);
