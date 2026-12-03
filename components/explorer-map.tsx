"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Provider } from "../lib/model";

type Pin = { provider: Provider; state: "off" | "network" | "out" };
const colors = { network: "#206b56", out: "#7856f6", off: "#c9c6cf" };

export default function ExplorerMap({ center, radius, pins }: { center: { lat: number; lng: number }; radius: number; pins: Pin[] }) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!host.current) return;
    const instance = L.map(host.current, { scrollWheelZoom: false, zoomAnimation: false }).setView([40.731, -73.959], 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>", maxZoom: 19 }).addTo(instance);
    map.current = instance;
    layer.current = L.layerGroup().addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
    observer.observe(host.current);
    return () => { observer.disconnect(); instance.remove(); map.current = null; layer.current = null; };
  }, []);

  useEffect(() => {
    const group = layer.current;
    if (!group || !map.current) return;
    group.clearLayers();
    const ring = L.circle([center.lat, center.lng], { radius: radius * 1609.34, color: "#7656ef", weight: 1.5, fillColor: "#7656ef", fillOpacity: 0.05, dashArray: "4 5", interactive: false }).addTo(group);
    map.current.fitBounds(ring.getBounds(), { padding: [12, 12], animate: false });
    const ordered = [...pins.filter((pin) => pin.state === "off"), ...pins.filter((pin) => pin.state !== "off")];
    for (const { provider, state } of ordered) {
      L.circleMarker([provider.lat, provider.lng], { radius: state === "off" ? 4 : 8, color: "#fff", weight: state === "off" ? 1 : 2, fillColor: colors[state], fillOpacity: state === "off" ? 0.7 : 1 })
        .addTo(group).bindTooltip(state === "off" ? "Filtered out" : `${provider.name}, ${state === "network" ? "in network" : "out of network"}`, { direction: "top" });
    }
  }, [center, radius, pins]);

  return <div className="explorer-map" ref={host} aria-label="Map of sample therapists in your radius"/>;
}
