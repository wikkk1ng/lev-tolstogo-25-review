import { apartmentsByFloor, upperUtilityRoom } from './apartment-plans.js?v=plan-boundaries';

const width = 1400;
const height = 1042;

// Match the flat fills of the source drawings while retaining lines, text and furniture.
const lowerRightColor = '#edf0b6';
const floorColors = [
  [[255, 242, 206], '#f7e4ea'], // Upper left
  [[253, 229, 221], '#d7ecf8'], // Central apartments
  [[210, 232, 250], '#ddf1e3'], // Upper right
  [[255, 209, 173], '#ffdeb4'], // Lower left
  [[214, 235, 231], lowerRightColor], // Lower right
];

function channelMask(center) {
  return Array.from({ length: 256 }, (_, value) => {
    const distance = Math.abs(value - center);
    return Math.max(0, Math.min(1, (14 - distance) / 8)).toFixed(2);
  }).join(' ');
}

const colorLayers = floorColors.map(([source, destination], i) => {
  const channels = source.map((channel, index) =>
    `<feFunc${'RGB'[index]} type="table" tableValues="${channelMask(channel)}"/>`).join('');
  return `<feComponentTransfer in="SourceGraphic">${channels}</feComponentTransfer>
    <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 1 1 0 -2" result="mask${i}"/>
    <feFlood flood-color="${destination}"/>
    <feComposite in2="mask${i}" operator="in" result="color${i}"/>`;
});
const colorNodes = floorColors.map((_, i) => `<feMergeNode in="color${i}"/>`).join('');
function paletteFilter(id, extraLayers = '') {
  return `<filter id="${id}" x="0%" y="0%" width="100%" height="100%"
      primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
    ${colorLayers.join('')}
    <feMerge result="palette"><feMergeNode in="SourceGraphic"/>${colorNodes}</feMerge>
    ${extraLayers}
  </filter>`;
}

// The 2.10 m² room belongs to the lower-right apartment only on floors 2 and 3.
const { left, top, right, bottom } = upperUtilityRoom;
const utilityColorLayer = `<feFlood x="${left / width}" y="${top / height}"
  width="${(right - left) / width}" height="${(bottom - top) / height}"
  flood-color="${lowerRightColor}" result="utilityColor"/>
  <feBlend in="palette" in2="utilityColor" mode="multiply"/>`;
document.body.insertAdjacentHTML('beforeend', `<svg class="floor-palette-definitions" width="0" height="0" aria-hidden="true">
  ${paletteFilter('floor-palette')}
  ${paletteFilter('floor-palette-upper', utilityColorLayer)}
</svg>`);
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
  image.toggleAttribute('data-upper-floor', floor > 1);
  image.src = `assets/floor-pdf-${floor}-detail.png`;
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
