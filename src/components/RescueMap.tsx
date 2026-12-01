import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Organisation } from '../types';

interface RescueMapProps {
  centerLat: number;
  centerLng: number;
  pickupLabel?: string;
  organisations?: Organisation[];
  heightClass?: string;
  onMapClick?: (lat: number, lng: number) => void;
  onSelectOrg?: (org: Organisation) => void;
}

export function RescueMap({
  centerLat,
  centerLng,
  pickupLabel = 'Selected Pickup Location',
  organisations = [],
  heightClass = 'h-80',
  onMapClick,
  onSelectOrg,
}: RescueMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handler = (e: L.LeafletMouseEvent) => {
      if (onMapClick) {
        onMapClick(
          Math.round(e.latlng.lat * 10000) / 10000,
          Math.round(e.latlng.lng * 10000) / 10000
        );
      }
    };

    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [onMapClick]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const boundsPoints: [number, number][] = [[centerLat, centerLng]];

    // Pickup location marker (CircleMarker avoids broken default PNG marker paths in bundlers)
    const pickupMarker = L.circleMarker([centerLat, centerLng], {
      radius: 10,
      fillColor: '#355B45',
      color: '#FAFAF5',
      weight: 3,
      opacity: 1,
      fillOpacity: 1,
    });
    pickupMarker.bindPopup(
      `<div style="font-family: DM Sans, sans-serif; min-width: 160px;">
        <div style="font-weight: 700; color: #355B45; margin-bottom: 2px;">${escapeHtml(pickupLabel)}</div>
        <div style="font-size: 12px; color: #55705F;">${centerLat.toFixed(4)}, ${centerLng.toFixed(4)}</div>
      </div>`
    );
    pickupMarker.addTo(group);

    // 10 km priority radius ring
    L.circle([centerLat, centerLng], {
      radius: 10000,
      color: '#355B45',
      weight: 1,
      dashArray: '4 4',
      fillColor: '#DDEFE5',
      fillOpacity: 0.14,
    }).addTo(group);

    organisations.slice(0, 25).forEach((org) => {
      const dist = org.distanceKm;
      const isClose = dist !== undefined && dist <= 10;
      const marker = L.circleMarker([org.latitude, org.longitude], {
        radius: isClose ? 8 : 6.5,
        fillColor: isClose ? '#4A7C59' : '#7A9B83',
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95,
      });

      const popupEl = document.createElement('div');
      popupEl.style.fontFamily = 'DM Sans, sans-serif';
      popupEl.style.minWidth = '190px';
      popupEl.innerHTML = `
        <div style="font-weight:700; color:#355B45; font-size:13px; margin-bottom:2px;">${escapeHtml(org.name)}</div>
        <div style="font-size:11px; color:#55705F; margin-bottom:4px;">${escapeHtml(org.orgType)} · ${escapeHtml(org.city)}, ${escapeHtml(org.state)}</div>
        ${dist !== undefined ? `<div style="font-size:12px; font-weight:600; color:#22392B; margin-bottom:4px;">${dist} km away · Up to ${org.capacityKg} kg</div>` : ''}
        ${org.isDemo ? '<div style="font-size:11px; color:#7B5B2A; margin-bottom:4px;">Sample DEMO DATA record</div>' : ''}
      `;

      if (onSelectOrg) {
        const btn = document.createElement('button');
        btn.textContent = 'View Details';
        btn.style.cssText =
          'margin-top:4px; padding:4px 10px; font-size:11px; font-weight:600; background:#355B45; color:#FAFAF5; border:none; border-radius:6px; cursor:pointer;';
        btn.onclick = () => onSelectOrg(org);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.addTo(group);

      if (dist === undefined || dist <= 40) {
        boundsPoints.push([org.latitude, org.longitude]);
      }
    });

    if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 13 });
    } else {
      map.setView([centerLat, centerLng], 12);
    }
  }, [centerLat, centerLng, pickupLabel, organisations, onSelectOrg]);

  return (
    <div className="rounded-xl border border-[#C9DFCF] bg-[#E8F0E8] overflow-hidden">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#FAFAF5] border-t border-[#C9DFCF] text-xs text-[#55705F]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#355B45] border-2 border-[#FAFAF5] ring-1 ring-[#355B45]" />
            Pickup Point (10 km ring shown)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4A7C59]" />
            Nearby Organisation (&le;10 km)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7A9B83]" />
            City / Regional Organisation
          </span>
        </div>
        {onMapClick && (
          <span className="text-[#355B45] font-medium">
            Tip: Click anywhere on the map to adjust pickup coordinates
          </span>
        )}
      </div>
    </div>
  );
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
