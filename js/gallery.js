// The first valid image is the card cover. No other listing is used as a fallback.
window.Gallery = (() => {
  const el = id => document.getElementById(id);
  const viewer = el('viewer'), stage = el('stage'), coverImage = el('cover');
  const button = el('galleryButton'), article = document.querySelector('article');
  const closeButton = el('closePhoto');
  let listing, photos = [], index = 0, start, suspended = [], fullscreenOwned = false;
  const active = () => !viewer.hidden;
  const src = photo => 'assets/' + photo.file;

  function cover(offer) {
    if (listing === offer && photos.length) return;
    listing = offer;
    photos = offer.photos.filter(p => /^[\w-]+\.(webp|jpg|png)$/i.test(p.file));
    coverImage.hidden = true;
    article.style.removeProperty('--photo');
    function loadFirst() {
      button.disabled = !photos.length;
      article.dataset.empty = String(!photos.length);
      if (!photos.length) {
        coverImage.removeAttribute('src');
        return;
      }
      const first = photos[0];
      coverImage.onload = () => {
        article.style.setProperty('--photo', 'url("' + src(first) + '")');
        coverImage.hidden = false;
      };
      coverImage.onerror = () => {
        photos.shift();
        loadFirst();
      };
      coverImage.alt = offer.name + ' · ' + first.label;
      coverImage.src = src(first);
    }
    loadFirst();
  }

  function show(n) {
    if (!photos.length) return close();
    index = (n + photos.length) % photos.length;
    const photo = photos[index];
    const img = new Image();
    img.alt = photo.label;
    img.draggable = false;
    const message = el('photoError');
    stage.replaceChildren(message, img);
    message.textContent = 'Loading photo…';
    img.onload = () => { if (img.isConnected) message.textContent = ''; };
    img.onerror = () => {
      if (!img.isConnected) return;
      img.remove();
      message.textContent = 'Photo unavailable';
    };
    img.src = src(photo);
    el('position').textContent = (index + 1) + ' / ' + photos.length;
    el('photoCaption').textContent = photo.label;
    el('prevPhoto').hidden = el('nextPhoto').hidden = photos.length < 2;
  }

  let lastTile = null;
  function thumbnails() {
    const grid = el('thumbnails');
    grid.replaceChildren();
    photos.forEach((photo,i) => {
      const tile = document.createElement('button');
      tile.className = 'tile';
      tile.type = 'button';
      tile.setAttribute('aria-haspopup','dialog');
      tile.setAttribute('aria-label','Expand photo '+(i+1)+' of '+photos.length+' · '+photo.label);
      const image = new Image();
      image.alt = photo.label;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.onerror = () => {
        tile.textContent = 'Unavailable';
        tile.disabled = true;
      };
      image.src = src(photo);
      const arrow = document.createElement('span');
      arrow.textContent = '⤢';
      arrow.setAttribute('aria-hidden','true');
      tile.append(image,arrow);
      tile.onclick = () => open(i,tile);
      grid.append(tile);
    });
    if (!photos.length) grid.textContent = 'No photos available';
  }

  async function open(first, tile) {
    if (active() || !photos.length) return;
    suspended = [...document.body.children].filter(node =>
      node !== viewer && node.tagName !== 'SCRIPT' && !node.inert);
    suspended.forEach(node => node.inert = true);
    viewer.hidden = false;
    el('photoTitle').textContent = listing.name;
    lastTile = tile;
    show(first);
    closeButton.focus({preventScroll:true});
    // Request inside the tap. Unsupported/denied fullscreen leaves the viewport overlay usable.
    if (!document.fullscreenElement && viewer.requestFullscreen) {
      try {
        await viewer.requestFullscreen({navigationUI:'hide'});
        if (!active() && document.fullscreenElement === viewer) await document.exitFullscreen();
      } catch { /* viewport fallback */ }
    }
  }

  function close() {
    if (!active()) return;
    fullscreenOwned = false;
    if (document.fullscreenElement === viewer) document.exitFullscreen().catch(() => {});
    viewer.hidden = true;
    stage.querySelector('img')?.remove();
    suspended.forEach(node => node.inert = false);
    suspended = [];
    start = null;
    (lastTile || (button.offsetWidth ? button : el('more'))).focus({preventScroll:true});
    lastTile = null;
  }

  coverImage.onclick = () => open(0,null);
  closeButton.onclick = close;
  el('prevPhoto').onclick = () => show(index - 1);
  el('nextPhoto').onclick = () => show(index + 1);
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === viewer) fullscreenOwned = true;
    else if (fullscreenOwned) close();
  });
  document.addEventListener('keydown', e => {
    if (!active()) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(index - 1);
    else if (e.key === 'ArrowRight') show(index + 1);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  stage.onpointerdown = e => {
    start = e.isPrimary ? e : null;
    if (start) stage.setPointerCapture(e.pointerId);
  };
  stage.onpointercancel = () => {start = null;};
  stage.onpointerup = e => {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX-start.clientX, dy = e.clientY-start.clientY;
    if (Math.abs(dx) > Math.max(42,Math.abs(dy)*1.4)) show(index + (dx < 0 ? 1 : -1));
    start = null;
  };
  return {cover,active,thumbnails};
})();
