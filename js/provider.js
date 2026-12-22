
/* Pinku's Home: Google Maps presentation adapter.
 * This module is the ONLY customer-preview module with direct Google SDK access.
 * No rental, customer, enquiry or inventory logic belongs here.
 * Coordinates are plain {lat,lng}; marker handles and SDK events remain internal.
 */
(function (global) {
  'use strict';
  let sdkPromise;
  let instancePromise;
  let authenticationError;

  function coordinates(position) {
    return {lat: position.lat, lng: position.lng};
  }

  function loadSdk(key, onAuthFailure) {
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((resolve, reject) => {
      let settled = false;
      let timer;
      const fail = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      };
      const callback = 'pinkusMapSdkReady';
      global.gm_authFailure = () => {
        const error = new Error('Authentication failed. Check billing and key restrictions.');
        authenticationError = error;
        fail(error);
        onAuthFailure?.(error);
      };
      global[callback] = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        delete global[callback];
        resolve();
      };
      const script = document.createElement('script');
      const url = new URL('https://maps.googleapis.com/maps/api/js');
      url.search = new URLSearchParams({key, callback, v: 'weekly', loading: 'async'}).toString();
      script.src = url.href;
      script.async = true;
      script.onerror = () => fail(new Error('sdk-network'));
      timer = setTimeout(() => fail(new Error('sdk-timeout')), 30000);
      document.head.append(script);
    });
    return sdkPromise;
  }

  async function createGoogleAdapter(container, options) {
    await loadSdk(options.key, options.onAuthFailure);
    options.stage?.('libraries');
    const maps = global.google.maps;
    const { Map: GoogleMap, Circle } = await maps.importLibrary('maps');
    const { AdvancedMarkerElement } = await maps.importLibrary('marker');
    if (authenticationError) throw authenticationError;
    options.stage?.('initialization');
    const map = new GoogleMap(container, {
      center: coordinates(options.center),
      zoom: options.zoom,
      mapId: options.mapId || 'DEMO_MAP_ID',
      mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
      gestureHandling: 'greedy', minZoom: 8, zoomControl: false, mapTypeId: "roadmap", cameraControl: false,
      zoomControlOptions: { position: maps.ControlPosition.LEFT_CENTER },
      clickableIcons: false
    });
    const tilesReady=new Promise(resolve=>maps.event.addListenerOnce(map,'tilesloaded',()=>resolve(true)));
    const projectionView = new maps.OverlayView();
    projectionView.onAdd = projectionView.draw = projectionView.onRemove = () => {};
    projectionView.setMap(map);

    let ring;
    function project(position) {
      const projection = projectionView.getProjection();
      if (!projection) return null;
      return projection.fromLatLngToContainerPixel(new maps.LatLng(position.lat, position.lng));
    }

    return Object.freeze({
      tilesReady,
      getZoom: () => map.getZoom(),
      zoomTo: level => map.setZoom(level),
      radius(position, metres, opacity=1) {
        const center = coordinates(position);
        if (!ring) ring = new Circle({
          map, center, radius: metres, clickable: false, draggable: false,
          fillColor: '#225379', fillOpacity: 0.095*opacity, strokeColor: '#316284',
          strokeOpacity: 0.53*opacity, strokeWeight: 1.5
        });
        else { ring.setOptions({center,radius:metres,fillOpacity:.095*opacity,strokeOpacity:.53*opacity}); }
      },
      contains: position => Boolean(map.getBounds()?.contains(coordinates(position))),
      project,
      panBy: (x, y) => map.panBy(x, y),
      panTo: position => map.panTo(coordinates(position)),
      fitBounds: (bounds, padding) => map.fitBounds(bounds, padding),
      reset: (position, zoom) => { map.setCenter(coordinates(position)); map.setZoom(zoom); },
      onZoom: handler => map.addListener('zoom_changed', handler),
      onDragStart: handler => map.addListener('dragstart', handler),
      onIdle: handler => map.addListener('idle', handler),
      onceIdle: handler => maps.event.addListenerOnce(map, 'idle', handler),
      onBackgroundClick: handler => map.addListener('click', event => {
        // Do not pass provider-specific events outside this adapter.
        const path = event?.domEvent?.composedPath?.() || [];
        if (path.some(node => node instanceof Element && node.matches('.pin, .bubble, .pin-button, .more'))) return;
        handler();
      }),
      createMarker(position, element, title) {
        const marker = new AdvancedMarkerElement({
          map, position: coordinates(position), content: element, title,
          anchorLeft: '-5%', anchorTop: '-95%'
        });
        maps.OverlayView.preventMapHitsAndGesturesFrom(element);
        return Object.freeze({
          setLayer: layer => { marker.zIndex = layer; },
          remove: () => { marker.map = null; }
        });
      },
      attachOverlay(position, element, draw) {
        const overlay = new maps.OverlayView();
        overlay.onAdd = () => {
          overlay.getPanes().floatPane.append(element);
          maps.OverlayView.preventMapHitsAndGesturesFrom(element);
        };
        overlay.draw = () => {
          const projection = overlay.getProjection();
          if (!projection) return;
          const point = new maps.LatLng(position.lat, position.lng);
          const div = projection.fromLatLngToDivPixel(point);
          const screen = projection.fromLatLngToContainerPixel(point);
          if (div && screen) draw({div, screen});
        };
        overlay.onRemove = () => element.remove();
        overlay.setMap(map);
        return Object.freeze({remove: () => overlay.setMap(null)});
      }
    });
  }

  global.PinkusMapProvider = Object.freeze({
    create(container, options) {
      // Single map instance per page, including concurrent create calls.
      if (!instancePromise) instancePromise = createGoogleAdapter(container, options);
      return instancePromise;
    },
    locationLink(position) {
      return 'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(position.lat + ',' + position.lng);
    }
  });
})(window);

