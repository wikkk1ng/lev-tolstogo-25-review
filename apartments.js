import { offers } from './offers.js';
import { apartmentsByFloor, firstFloorOffices } from './apartment-plans.js?v=office-areas';

const width = 1400;
const height = 1042;

const hotspots = document.querySelector('#apartment-hotspots');
const dialog = document.querySelector('#apartment-dialog');
const title = document.querySelector('#apartment-title');
const details = document.querySelector('#apartment-details');
const figure = document.querySelector('#apartment-figure');
const legend = document.querySelector('#apartment-rooms');
const legendPanel = legend.closest('.apartment-legend');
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

function openPlan({ outline, heading, subtitle, unitId, rooms = [] }, floor) {
  const { left, top, w, h } = bounds(outline, 4);

  title.textContent = heading;
  details.textContent = subtitle;
  const offer = document.querySelector('#apartment-offer');
  offer.textContent = offers[unitId] || '';
  offer.hidden = !offer.textContent;
  figure.style.setProperty('--crop-ratio', w / h);

  const image = new Image();
  image.src = siteContent.floors.find(plan => plan.floor === floor).image;
  image.alt = `Фрагмент поэтажного чертежа. ${heading}, ${subtitle.toLowerCase()}`;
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
  legendPanel.hidden = entries.length === 0;
  dialog.showModal();
  close.focus();
}

function createHotspot(plan, floor, className) {
  const { outline, badge, badgeText, name } = plan;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', name);
  button.title = name;
  const { left, top, w, h } = bounds(outline);
  button.style.left = `${100 * left / width}%`;
  button.style.top = `${100 * top / height}%`;
  button.style.width = `${100 * w / width}%`;
  button.style.height = `${100 * h / height}%`;
  button.style.clipPath = polygon(outline, left, top, w, h);

  const label = document.createElement('span');
  label.textContent = badgeText;
  label.setAttribute('aria-hidden', 'true');
  label.style.left = `${100 * (badge[0] - left) / w}%`;
  label.style.top = `${100 * (badge[1] - top) / h}%`;
  button.append(label);
  button.addEventListener('click', () => {
    if (className === 'office-hotspot') button.focus();
    openPlan(plan, floor);
  });
  return button;
}

function showFloor(floor) {
  const apartments = apartmentsByFloor[floor].map(apartment => createHotspot({
    ...apartment,
    unitId: `flat-${floor}-${apartment.area.replace(",", "")}`,
    heading: `Квартира ${apartment.area} м²`,
    subtitle: `${floor} этаж`,
    badgeText: apartment.area,
    name: `Открыть квартиру ${apartment.area} м², ${floor} этаж`,
  }, floor, 'apartment-hotspot'));
  const offices = floor === 1 ? firstFloorOffices.map(office => createHotspot({
    ...office,
    unitId: `office-1-${office.area.replace(",", "")}`,
    heading: 'Нежилое помещение',
    subtitle: `1 этаж · ${office.position}`,
    badgeText: office.area,
    name: `Открыть нежилое помещение ${office.area} м², ${office.position}, 1 этаж`,
  }, floor, 'office-hotspot')) : [];
  hotspots.replaceChildren(...apartments, ...offices);
}

document.querySelectorAll('button[data-floor]').forEach(button => {
  button.addEventListener('click', () => showFloor(Number(button.dataset.floor)));
});
close.addEventListener('click', () => dialog.close());
showFloor(1);
