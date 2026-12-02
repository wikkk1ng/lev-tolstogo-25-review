const menu = document.querySelector('.menu-button');
let selectedFloor = 1;
const floorImage = document.querySelector('#floor-image');
const floorOffices = document.querySelector('#floor-offices');
const officeLegend = document.querySelector('.office-legend');
document.querySelectorAll('[data-floor]').forEach(button => button.addEventListener('click', () => {
 selectedFloor = Number(button.dataset.floor);
 floorImage.toggleAttribute('data-upper-floor', selectedFloor > 1);
 floorOffices.toggleAttribute('hidden', selectedFloor !== 1);
 officeLegend.hidden = selectedFloor !== 1;
 const floor = siteContent.floors.find(f => f.floor === selectedFloor);
 floorImage.src = floor.preview;
 floorImage.alt = `Полный план ${selectedFloor}-го этажа`;
 document.querySelector('#floor-label').textContent = `План ${selectedFloor}-го этажа`;
 document.querySelector('#floor-preview').setAttribute('aria-label', `Открыть галерею планировок с ${selectedFloor}-го этажа`);
 document.querySelector('#floor-inquiry').dataset.inquiry = `Квартиры на ${selectedFloor}-м этаже`;
 document.querySelectorAll('[data-floor]').forEach(b => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); });
}));
const imageDialog = document.querySelector('#image-dialog');
const viewerTitle = document.querySelector('#viewer-title');
const viewerImage = document.querySelector('#viewer-image');
const viewerOffices = document.querySelector('#viewer-offices');
const imageViewport = document.querySelector('#image-viewport');
const floorPicker = document.querySelector('#floor-gallery-picker');
const floorButtons = floorPicker.querySelectorAll('[data-floor-slide]');
const renderCaption = document.querySelector('#render-caption');
const renderCards = Array.from(document.querySelectorAll('#gallery [data-view-image]'));
const galleries = {
 floor: siteContent.floors.map(({ floor, image }) => ({ floor, image, title: `План ${floor}-го этажа` })),
 render: renderCards.map(({ dataset }) => ({ image: dataset.viewImage, title: dataset.viewTitle })),
};
const touchPoints = new Map();
let slideIndex = 0;
let swipeStart = null;
let zoom = 1;
let fitWidth = 0;
function applyZoom(){
 viewerImage.style.width = `${fitWidth * zoom}px`;
 document.querySelector('#zoom-level').textContent = `${Math.round(zoom * 100)}%`;
 document.querySelector('#zoom-out').disabled = zoom <= 1;
 document.querySelector('#zoom-in').disabled = zoom >= 4;
}
function fitImage(){
 if(!viewerImage.naturalWidth) return;
 const availableWidth = Math.max(200, imageViewport.clientWidth - 32);
 const availableHeight = Math.max(200, imageViewport.clientHeight - 32);
 fitWidth = Math.min(availableWidth, availableHeight * viewerImage.naturalWidth / viewerImage.naturalHeight, viewerImage.naturalWidth);
 zoom = 1; applyZoom(); imageViewport.scrollTo(0,0);
}
viewerImage.addEventListener('load',fitImage);
function showSlide(index) {
 const slides = galleries[imageDialog.dataset.gallery];
 slideIndex = (index + slides.length) % slides.length;
 const slide = slides[slideIndex];
 viewerImage.toggleAttribute('data-upper-floor', slide.floor > 1);
 viewerOffices.toggleAttribute('hidden', slide.floor !== 1);
 viewerTitle.textContent = slide.title;
 if (imageDialog.dataset.gallery === 'floor') {
  floorButtons.forEach(button => {
   button.setAttribute('aria-pressed', String(Number(button.dataset.floorSlide) === slide.floor));
  });
 } else {
  renderCaption.textContent = `${slide.title} · ${slideIndex + 1} / ${slides.length}`;
 }
 fitWidth = 0;
 zoom = 1;
 applyZoom();
 imageViewport.scrollTo(0, 0);
 viewerImage.alt = slide.title;
 viewerImage.src = slide.image;
 if (imageDialog.open && viewerImage.complete) fitImage();
}

function openGallery(gallery, index) {
 imageDialog.dataset.gallery = gallery;
 floorPicker.hidden = gallery !== 'floor';
 renderCaption.hidden = gallery !== 'render';
 showSlide(index);
 imageDialog.showModal();
 document.querySelector('#viewer-close').focus();
 if (viewerImage.complete) fitImage();
}

function zoomAt(nextZoom, from, to = from) {
 const before = viewerImage.getBoundingClientRect();
 if (!fitWidth || !before.width || !before.height) return;
 const imageX = (from.x - before.left) / before.width;
 const imageY = (from.y - before.top) / before.height;
 zoom = Math.max(1, Math.min(4, nextZoom));
 applyZoom();
 const after = viewerImage.getBoundingClientRect();
 imageViewport.scrollLeft += after.left + imageX * after.width - to.x;
 imageViewport.scrollTop += after.top + imageY * after.height - to.y;
}

imageViewport.addEventListener('wheel', event => {
 if (!fitWidth || !event.deltaY) return;
 event.preventDefault();
 const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? imageViewport.clientHeight : 1;
 const delta = event.deltaY * multiplier;
 const scale = Math.exp(Math.max(-.7, Math.min(.7, -delta / 480)));
 zoomAt(zoom * scale, { x: event.clientX, y: event.clientY });
}, { passive: false });

function pinchGeometry([a, b]) {
 return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
}

imageViewport.addEventListener('pointerdown', event => {
 if (event.pointerType !== 'touch' || touchPoints.size >= 2) return;
 swipeStart = touchPoints.size === 0 && zoom === 1
  ? { id: event.pointerId, x: event.clientX, y: event.clientY }
  : null;
 touchPoints.set(event.pointerId, { x: event.clientX, y: event.clientY });
 imageViewport.setPointerCapture(event.pointerId);
});
imageViewport.addEventListener('pointermove', event => {
 const previous = touchPoints.get(event.pointerId);
 if (!previous) return;
 const before = [...touchPoints.values()];
 const current = { x: event.clientX, y: event.clientY };
 touchPoints.set(event.pointerId, current);
 if (touchPoints.size === 1) {
  if (zoom > 1) {
   imageViewport.scrollLeft += previous.x - current.x;
   imageViewport.scrollTop += previous.y - current.y;
  }
  return;
 }
 const from = pinchGeometry(before);
 const to = pinchGeometry([...touchPoints.values()]);
 if (from.distance > 0) zoomAt(zoom * to.distance / from.distance, from, to);
});
imageViewport.addEventListener('pointerup', event => {
 if (swipeStart?.id !== event.pointerId) return;
 const dx = event.clientX - swipeStart.x;
 const dy = event.clientY - swipeStart.y;
 if (zoom === 1 && Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
  showSlide(slideIndex + (dx < 0 ? 1 : -1));
 }
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
 imageViewport.addEventListener(eventName, event => {
  touchPoints.delete(event.pointerId);
  if (swipeStart?.id === event.pointerId) swipeStart = null;
 });
}
imageDialog.addEventListener('close', () => {
 touchPoints.clear();
 swipeStart = null;
});

document.querySelector('#floor-preview').addEventListener('click', () => {
 openGallery('floor', galleries.floor.findIndex(slide => slide.floor === selectedFloor));
});
floorButtons.forEach(button => button.addEventListener('click', () => {
 showSlide(galleries.floor.findIndex(slide => slide.floor === Number(button.dataset.floorSlide)));
}));
document.querySelector('#viewer-previous').addEventListener('click', () => showSlide(slideIndex - 1));
document.querySelector('#viewer-next').addEventListener('click', () => showSlide(slideIndex + 1));
imageDialog.addEventListener('keydown', event => {
 if (zoom > 1) return;
 if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
 event.preventDefault();
 showSlide(slideIndex + (event.key === 'ArrowRight' ? 1 : -1));
});
renderCards.forEach((button, index) => button.addEventListener('click', () => {
 openGallery('render', index);
}));
document.querySelector('#zoom-in').addEventListener('click',()=>{zoom=Math.min(4,zoom+.5);applyZoom();});
document.querySelector('#zoom-out').addEventListener('click',()=>{zoom=Math.max(1,zoom-.5);applyZoom();});
document.querySelector('#zoom-reset').addEventListener('click',fitImage);
document.querySelector('#viewer-close').addEventListener('click',()=>imageDialog.close());
imageDialog.addEventListener('click',e=>{if(e.target===imageDialog){const r=imageDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)imageDialog.close();}});
window.addEventListener('resize',()=>{if(imageDialog.open)fitImage();});
const nav = document.querySelector('#nav');
function closeMenu(){ nav.classList.remove('open'); menu.setAttribute('aria-expanded','false'); menu.setAttribute('aria-label','Открыть меню'); }
menu.addEventListener('click', () => { const open = nav.classList.toggle('open'); menu.setAttribute('aria-expanded',String(open)); menu.setAttribute('aria-label',open ? 'Закрыть меню' : 'Открыть меню'); });
nav.querySelectorAll('a').forEach(a => a.addEventListener('click',closeMenu));
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeMenu(); });
const dialog = document.querySelector('#inquiry-dialog');
document.addEventListener('click', e => { const button = e.target.closest('[data-inquiry]'); if(!button) return; document.querySelector('#selected-plan').textContent = button.dataset.inquiry; dialog.querySelector('form').reset(); dialog.querySelector('.form-status').textContent = ''; dialog.showModal(); });
document.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if(e.target === dialog){const r=dialog.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();} });
document.querySelectorAll('form').forEach(form => {
 const phone = form.querySelector('[name="phone"]');
 phone.addEventListener('input', () => phone.setCustomValidity(''));
 form.addEventListener('submit', e => { e.preventDefault(); const digits=phone.value.replace(/\D/g,''); if(!/^[+0-9()\s-]+$/.test(phone.value) || digits.length < 10 || digits.length > 15){phone.setCustomValidity('Введите номер из 10–15 цифр.');phone.reportValidity();return;} form.querySelector('.form-status').textContent='Форма проверена. Это демонстрация: заявка не отправлена, данные не сохранены.'; });
});


const siteHeader = document.querySelector('.site-header');
const heroTitle = document.querySelector('#hero-title');
function updateHeaderBackdrop() {
 const fadeStart = siteHeader.offsetHeight + 16;
 siteHeader.classList.toggle('site-header--hero',
  heroTitle.getBoundingClientRect().top > fadeStart);
}
updateHeaderBackdrop();
window.addEventListener('scroll', updateHeaderBackdrop, {passive:true});
window.addEventListener('resize', updateHeaderBackdrop);

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
 const reveal = new IntersectionObserver((entries, observer) => {
  for (const { target, isIntersecting } of entries) {
   if (!isIntersecting) continue;
   observer.unobserve(target);
   target.animate([
    { opacity: 0.74, transform: 'translateY(10px)' },
    { opacity: 1, transform: 'translateY(0)' },
   ], { duration: 340, easing: 'ease-out' });
  }
 }, { threshold: 0.08 });
 document.querySelectorAll('[data-reveal]').forEach(element => reveal.observe(element));
}
