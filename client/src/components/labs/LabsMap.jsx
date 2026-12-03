import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function LabsMap({ labs = [], selectedLabId = null }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([22.5645, 72.9289], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const mappable = labs.filter(
      (l) => l.latitude !== null && l.latitude !== undefined && l.longitude !== null && l.longitude !== undefined
    );

    if (mappable.length === 0) return;

    const bounds = [];
    for (const lab of mappable) {
      const lat = Number(lab.latitude);
      const lng = Number(lab.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      bounds.push([lat, lng]);
      const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
      const marker = L.circleMarker([lat, lng], {
        radius: String(lab.id) === String(selectedLabId) ? 11 : 8,
        color: '#144519',
        fillColor: '#2e7d32',
        fillOpacity: 0.9,
        weight: 2,
      });

      marker.bindPopup(
        `<div style="min-width:190px;font-family:inherit;">
          <strong>${lab.lab_name}</strong><br/>
          <small>${lab.address}, ${lab.district}, ${lab.state}</small><br/>
          <small>Fee: ₹${lab.base_fee} · Capacity: ${lab.daily_capacity}/day</small><br/>
          <a href="${directionsUrl}" target="_blank" rel="noreferrer" style="color:#1b5e20;font-weight:600;">Get Directions →</a>
        </div>`
      );
      marker.addTo(layer);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 11);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [30, 30] });
    }
  }, [labs, selectedLabId]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '320px',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border)',
        overflow: 'hidden',
        marginBottom: '22px',
      }}
      aria-label="Map of verified soil testing laboratories"
    />
  );
}

export default LabsMap;
