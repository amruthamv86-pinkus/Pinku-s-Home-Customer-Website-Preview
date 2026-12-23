// Map preview settings. No credentials or server pricing rules belong here.
window.PINKUS_SETTINGS = Object.freeze({
  // Website-restricted Maps JavaScript browser key only. Blank keeps tester mode.
  mapsBrowserKey: '',
  tooltipIdleTimeoutSeconds: 45,
  maximumShortlistedProperties: 3,
  initialMapZoom: 11,
  tooltipMinZoom: 15,
  adminWhatsApp: '919986898076',
  previewLimits: { submissionsPerDay: 3, cooldownSeconds: 60 },
  overviewCenter: Object.freeze({lat:12.9716, lng:77.5946}),
  markerLabelMinZoom: 16,
  eventsEndpoint: '', // Optional reviewed HTTPS collector. Blank disables analytics.
  radiusMetres: 3000,
  introMs: 3000
});
