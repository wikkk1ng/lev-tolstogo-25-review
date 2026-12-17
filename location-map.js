import { places } from './location-places.js?v=client-review';

const home = [48.377037, 54.310623];
const mapElement = document.querySelector('#infrastructure-map');
const filters = document.querySelector('.map-filters');
const detail = document.querySelector('.map-filter-detail');
const status = document.querySelector('.map-status');
const reset = document.querySelector('.map-reset');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const categories = {
  all: { label: 'Всё рядом', icon: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>' },
  education: { label: 'Образование', icon: '<path d="m2 9 10-5 10 5-10 5L2 9Zm4 2v6c4 3 8 3 12 0v-6m4-2v7"/>' },
  health: { label: 'Здоровье', icon: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8m-4-4v8"/>' },
  sport: { label: 'Спорт', icon: '<path d="M2 10v4m3-7v10m4-12v14m6-14v14m4-12v10m3-7v4M9 12h6"/>' },
  groceries: { label: 'Магазины', icon: '<path d="M5 9h14l1 11H4L5 9Zm4 1V7a3 3 0 0 1 6 0v3"/>' },
  parks: { label: 'Парки и скверы', icon: '<path d="M12 21v-6m0 1H5l4-5H7l5-8 5 8h-2l4 5h-7"/>' },
  transport: { label: 'Транспорт', icon: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 10h14M8 14h.01m8 0h.01M8 18v3m8-3v3"/>' },
  home: { label: 'Льва Толстого, 25', icon: '<path d="m2 11 10-8 10 8M5 10v10h14V10m-9 10v-7h4v7"/>' },
};

const icon = path => `<svg class="map-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const toolButtons = new Map();
let current = 'all';
let map;
let api;
let loaded = false;
let markers = new Map();

const house = {
  category: 'home',
  name: 'Клубный дом «Льва Толстого, 25»',
  label: 'Льва Толстого, 25',
  address: 'Ульяновск, ул. Льва Толстого, 25',
  location: home,
};
const overview = places.filter(place =>
  place.category === 'groceries' || place.category === 'transport' || place.name.startsWith('Школа'));
const shortLabels = {
  'Школа № 6 им. И.Н. Ульянова': 'Школа № 6',
  'Детская городская клиническая больница №1': 'Детская больница № 1',
  'Городская поликлиника № 2': 'Поликлиника № 2',
  'Улица Льва Толстого': 'Ост. Льва Толстого',
  'Улица 12 Сентября': 'Ост. 12 Сентября',
};
let houseMarker;
let labelFrame = 0;

function overviewCamera() {
  const longitudeSpan = Math.max(...overview.map(place => Math.abs(place.location[0] - home[0])));
  const latitudeSpan = Math.max(...overview.map(place => Math.abs(place.location[1] - home[1])));
  const bounds = new api.LngLatBounds([home[0] - longitudeSpan, home[1] - latitudeSpan], [home[0] + longitudeSpan, home[1] + latitudeSpan]);
  const attribution = mapElement.querySelector('.maplibregl-ctrl-attrib');
  const verticalPadding = Math.max(60, (attribution?.offsetHeight ?? 0) + 25);
  const padding = { top: verticalPadding, bottom: verticalPadding, left: 46, right: 46 };
  const camera = map.cameraForBounds(bounds, { padding, maxZoom: 16.2 });
  return { center: home, zoom: camera?.zoom ?? 14.8 };
}

function scheduleLabels() {
  if (labelFrame || !houseMarker) return;
  labelFrame = requestAnimationFrame(() => {
    labelFrame = 0;
    positionLabels();
  });
}

function positionLabels() {
  const width = mapElement.clientWidth;
  const height = mapElement.clientHeight;
  const entries = [[house, houseMarker], ...markers];
  const visible = entries.map(([place, marker]) => {
    const center = map.project(place.location);
    const pin = marker.getElement();
    const label = pin.querySelector('.map-pin-label');
    const leader = pin.querySelector('.map-pin-leader');
    return { place, center, label, leader, radius: pin.offsetWidth / 2 };
  });

  const frame = mapElement.getBoundingClientRect();
  const controls = [reset, ...mapElement.querySelectorAll('.maplibregl-ctrl-group, .maplibregl-ctrl-attrib')];
  const occupied = controls.map(control => {
    const rect = control.getBoundingClientRect();
    return { x: rect.left - frame.left, y: rect.top - frame.top, w: rect.width, h: rect.height };
  });
  for (const { center, radius } of visible) {
    occupied.push({ x: center.x - radius, y: center.y - radius, w: radius * 2, h: radius * 2 });
  }
  const overlaps = (a, b) => a.x < b.x + b.w + 2 && a.x + a.w + 2 > b.x &&
    a.y < b.y + b.h + 2 && a.y + a.h + 2 > b.y;
  const layouts = visible.map(entry => {
    const { place, center, label, radius } = entry;
    const w = label.offsetWidth;
    const h = label.offsetHeight;
    const { x, y } = center;
    const gap = radius + 4;
    const distances = priority(place) < 2 ? [gap, gap + 8, gap + 16, gap + 24, gap + 32, gap + 40] : [gap];
    if (width < 360 && priority(place) < 2) distances.push(gap + 48, gap + 56, gap + 64, gap + 76, gap + 88);
    const candidatePositions = distances.flatMap(distance => {
      const diagonal = distance * .72;
      return [
        [x + distance, y - h / 2],
        [x - w - distance, y - h / 2],
        [x - w / 2, y - h - distance],
        [x - w / 2, y + distance],
        [x + diagonal, y - h - diagonal],
        [x - w - diagonal, y - h - diagonal],
        [x + diagonal, y + diagonal],
        [x - w - diagonal, y + diagonal],
        [x - w / 2 + distance / 2, y - h - distance],
        [x - w / 2 - distance / 2, y - h - distance],
      ];
    });
    const candidates = x >= 0 && y >= 0 && x <= width && y <= height ? candidatePositions
      .map(([x, y]) => ({ x, y, w, h }))
      .filter(box => box.x >= 6 && box.y >= 6 && box.x + w <= width - 6 && box.y + h <= height - 6 &&
        !occupied.some(other => overlaps(box, other))) : [];
    return { ...entry, candidates };
  });
  layouts.sort((a, b) => priority(a.place) - priority(b.place) || a.candidates.length - b.candidates.length);
  for (const { center: { x, y }, label, leader, radius, candidates } of layouts) {
    const box = candidates.find(candidate => !occupied.some(other => overlaps(candidate, other)));
    label.classList.toggle('map-pin-label-visible', Boolean(box));
    leader.hidden = true;
    if (!box) continue;
    const dx = Math.max(box.x, Math.min(x, box.x + box.w)) - x;
    const dy = Math.max(box.y, Math.min(y, box.y + box.h)) - y;
    const length = Math.hypot(dx, dy);
    if (length - radius > 7) {
      leader.hidden = false;
      leader.style.width = `${length - radius + 1}px`;
      leader.style.transform = `rotate(${Math.atan2(dy, dx)}rad) translateX(${radius - 1}px)`;
    }
    label.style.transform = `translate(${Math.round(box.x - x + radius)}px, ${Math.round(box.y - y + radius)}px)`;
    occupied.push(box);
  }
}

function priority(place) {
  if (place === house) return 0;
  return overview.includes(place) ? 1 : 2;
}

function setFilter(key) {
  current = key;
  for (const [name, button] of toolButtons) {
    button.setAttribute('aria-pressed', String(name === key));
    button.lastElementChild.textContent = name === key ? '−' : '+';
  }
  const visible = key === 'all' ? places : places.filter(place => place.category === key);
  if (key === 'all') {
    detail.replaceChildren();
  } else {
    const title = document.createElement('h3');
    title.textContent = categories[key].label;
    const list = document.createElement('ul');
    for (const place of visible) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'map-place-button';
      button.textContent = place.name;
      button.disabled = !loaded;
      button.addEventListener('click', () => {
        const marker = markers.get(place);
        if (!marker) return;
        map.easeTo({ center: place.location, zoom: Math.max(map.getZoom(), 16.1), duration: reducedMotion.matches ? 0 : 420 });
        if (!marker.getPopup().isOpen()) marker.togglePopup();
      });
      item.append(button);
      list.append(item);
    }
    detail.replaceChildren(title, list);
  }
  if (!loaded) return;
  for (const marker of markers.values()) marker.remove();
  markers = new Map(visible.map(place => [place, addPin(place)]));
  if (key === 'all') {
    map.jumpTo(overviewCamera());
    scheduleLabels();
    return;
  }
  const bounds = new api.LngLatBounds(home, home);
  for (const place of visible) bounds.extend(place.location);
  map.fitBounds(bounds, { padding: 45, maxZoom: 16.2, duration: reducedMotion.matches ? 0 : 440 });
  scheduleLabels();
}

function addPin(place) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `map-pin map-pin-${place.category}`;
  button.setAttribute('aria-label', place.name);
  button.title = place.name;
  button.innerHTML = icon(categories[place.category].icon);
  const label = document.createElement('span');
  label.className = 'map-pin-label';
  label.setAttribute('aria-hidden', 'true');
  label.textContent = place.label ?? shortLabels[place.name] ?? place.name;
  const leader = document.createElement('span');
  leader.className = 'map-pin-leader';
  leader.hidden = true;
  button.append(leader, label);

  const content = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = place.name;
  const text = document.createElement('p');
  text.textContent = place.address || categories[place.category].label;
  content.append(title, text);
  const popup = new api.Popup({ offset: 19, maxWidth: '240px', focusAfterOpen: false }).setDOMContent(content);
  return new api.Marker({ element: button }).setLngLat(place.location).setPopup(popup).addTo(map);
}

async function loadMap() {
  const showFallback = () => {
    status.textContent = 'Интерактивная карта недоступна. Показана схема района.';
  };
  const timer = window.setTimeout(showFallback, 12000);
  try {
    api = await import('./assets/vendor/maplibre/maplibre-gl.mjs');
    api.setWorkerUrl(new URL('./assets/vendor/maplibre/maplibre-gl-worker.mjs', import.meta.url).href);
    map = new api.Map({
      container: mapElement,
      transformRequest(url) {
        return { url, credentials: 'omit', referrerPolicy: 'no-referrer' };
      },
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: home,
      zoom: 15.2,
      minZoom: 12.5,
      maxZoom: 19,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      locale: {
        'NavigationControl.ZoomIn': 'Приблизить',
        'NavigationControl.ZoomOut': 'Отдалить',
        'Popup.Close': 'Закрыть',
        'AttributionControl.ToggleAttribution': 'Источники карты',
      },
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new api.NavigationControl({ showCompass: false }), 'bottom-left');
    map.once('load', () => {
      for (const layer of map.getStyle().layers) {
        if (layer['source-layer'] === 'poi') {
          map.setLayoutProperty(layer.id, 'visibility', 'none');
          continue;
        }
        if (layer.type === 'symbol' && JSON.stringify(layer.layout?.['text-field'] ?? '').includes('name:nonlatin')) {
          map.setLayoutProperty(layer.id, 'text-field',
            ['coalesce', ['get', 'name:nonlatin'], ['get', 'name'], ['get', 'name:latin'], ['get', 'name_en']]);
        }
      }
      // A loaded style can still have an empty canvas if the tiles failed.
      function revealMap() {
        if (!map.queryRenderedFeatures().length) return;
        map.off('idle', revealMap);
        window.clearTimeout(timer);
        status.textContent = '';
        mapElement.removeAttribute('inert');
        document.querySelector('.map-static').hidden = true;
        reset.hidden = false;
        houseMarker = addPin(house);
        map.on('move', scheduleLabels);
        map.on('resize', scheduleLabels);
        document.fonts.ready.then(scheduleLabels);
        loaded = true;
        setFilter(current);
      }
      map.on('idle', revealMap);
      revealMap();
    });
  } catch {
    window.clearTimeout(timer);
    showFallback();
  }
}

for (const [key, category] of Object.entries(categories)) {
  if (key === 'home') continue;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'map-filter';
  button.innerHTML = `${icon(category.icon)}<span>${category.label}</span><span class="map-filter-symbol" aria-hidden="true"></span>`;
  button.addEventListener('click', () => setFilter(current === key ? 'all' : key));
  filters.append(button);
  toolButtons.set(key, button);
}
setFilter('all');

reset.innerHTML = icon(categories.all.icon);
reset.addEventListener('click', () => {
  map.easeTo({ ...overviewCamera(), duration: reducedMotion.matches ? 0 : 420 });
});

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    loadMap();
  }, { rootMargin: '260px' });
  observer.observe(mapElement);
} else {
  loadMap();
}
