import { apartmentsByFloor } from './apartment-plans.js?v=anchored-room';

const width = 1400;
const height = 1042;

const hotspots = document.querySelector('#apartment-hotspots');
const dialog = document.querySelector('#apartment-dialog');
const title = document.querySelector('#apartment-title');
const details = document.querySelector('#apartment-details');
const figure = document.querySelector('#apartment-figure');
const legend = document.querySelector('#apartment-rooms');
const close = document.querySelector('#apartment-close');

function polygon(points, left, top, w, h) {
  return `polygon(${points.map(([x, y]) => `${100 * (x - left) / w}% ${100 * (y - top) / h}%`).join(', ')})`;
}

function bounds(points, padding = 0) {
  const left = Math.min(...points.map(([x]) => x)) - padding;
  const top = Math.min(...points.map(([, y]) => y)) - padding;
  const w = Math.max(...points.map(([x]) => x)) + padding - left;
  const h = Math.max(...points.map(([, y]) => y)) + padding - top;
  return { left, top, w, h };
}

function openApartment(apartment, floor) {
  const { outline, area, rooms } = apartment;
  const { left, top, w, h } = bounds(outline, 4);

  title.textContent = `Квартира ${area} м²`;
  details.textContent = `${floor} этаж`;
  figure.style.setProperty('--crop-ratio', w / h);

  const image = new Image();
  image.src = siteContent.floors.find(plan => plan.floor === floor).image;
  image.alt = `Фрагмент поэтажного чертежа квартиры ${area} м²`;
  image.style.width = `${100 * width / w}%`;
  image.style.left = `${-100 * left / w}%`;
  image.style.top = `${-100 * top / h}%`;

  const drawing = document.createElement('div');
  drawing.className = 'apartment-drawing';
  drawing.style.clipPath = polygon(outline, left, top, w, h);
  drawing.append(image);

  const entries = rooms.map(([name, x, y], i) => {
    const marker = document.createElement('span');
    marker.className = 'apartment-room-marker';
    marker.textContent = i + 1;
    marker.setAttribute('aria-hidden', 'true');
    marker.style.left = `${100 * (x - left) / w}%`;
    marker.style.top = `${100 * (y - top) / h}%`;
    drawing.append(marker);

    const row = document.createElement('li');
    row.textContent = name;
    return row;
  });

  figure.replaceChildren(drawing);
  legend.replaceChildren(...entries);
  dialog.showModal();
  close.focus();
}

function showApartments(floor) {
  const buttons = apartmentsByFloor[floor].map(apartment => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'apartment-hotspot';
    const name = `Открыть квартиру ${apartment.area} м², ${floor} этаж`;
    button.setAttribute('aria-label', name);
    button.title = name;
    const { left, top, w, h } = bounds(apartment.outline);
    button.style.left = `${100 * left / width}%`;
    button.style.top = `${100 * top / height}%`;
    button.style.width = `${100 * w / width}%`;
    button.style.height = `${100 * h / height}%`;
    button.style.clipPath = polygon(apartment.outline, left, top, w, h);

    const badge = document.createElement('span');
    badge.textContent = apartment.area;
    badge.setAttribute('aria-hidden', 'true');
    badge.style.left = `${100 * (apartment.badge[0] - left) / w}%`;
    badge.style.top = `${100 * (apartment.badge[1] - top) / h}%`;
    button.append(badge);
    button.addEventListener('click', () => openApartment(apartment, floor));
    return button;
  });
  hotspots.replaceChildren(...buttons);
}

document.querySelectorAll('button[data-floor]').forEach(button => {
  button.addEventListener('click', () => showApartments(Number(button.dataset.floor)));
});
close.addEventListener('click', () => dialog.close());
showApartments(1);
