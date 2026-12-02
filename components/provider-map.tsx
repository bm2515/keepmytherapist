"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Match } from "../lib/match";
import { locations } from "../lib/model";

export function pinColor(match: Match) {
  if (match.inNetwork) {
    return match.provider.openingDays === null ? "#73727c" : "#206b56";
  }
  return match.provider.openingDays === null ? "#73727c" : "#7856f6";
}

export default function ProviderMap({
  matches,
  selected,
  onSelect,
  location,
}: {
  matches: Match[];
  selected: string;
  onSelect: (id: string) => void;
  location: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!host.current) return;
    const container = host.current;
    const instance = L.map(container, { scrollWheelZoom: false, zoomAnimation: false }).setView(
      [40.731, -73.959],
      11,
    );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>",
      maxZoom: 19,
    }).addTo(instance);
    map.current = instance;
    layer.current = L.layerGroup().addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize({pan:false}));
    observer.observe(container);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
      layer.current = null;
    };
  }, []);

  useEffect(() => {
    const center = locations.find((place) => place.name === location);
    if (center) map.current?.setView([center.lat, center.lng], 12);
    else map.current?.setView([40.731, -73.959], 11);
  }, [location]);

  useEffect(() => {
    const pins = layer.current;
    if (!pins) return;
    pins.clearLayers();
    const active = matches.find((match) => match.provider.id === selected);
    const ordered = [
      ...matches.filter((match) => match !== active),
      ...(active ? [active] : []),
    ];
    for (const match of ordered) {
      const { provider } = match;
      const focused = provider.id === selected;
      const label = document.createElement("span");
      label.textContent = match.fit === null ? provider.name : `${provider.name} (${match.fit}% fit)`;
      if (focused) {
        L.circleMarker([provider.lat, provider.lng], {
          radius: 19,
          color: pinColor(match),
          weight: 2,
          fillColor: pinColor(match),
          fillOpacity: 0.22,
          interactive: false,
        }).addTo(pins);
      }
      L.circleMarker([provider.lat, provider.lng], {
        radius: focused ? 10 : 7,
        color: "#ffffff",
        weight: focused ? 3 : 2,
        fillColor: pinColor(match),
        fillOpacity: 1,
      })
        .addTo(pins)
        .bindTooltip(label, { direction: "top", offset: [0, -8] })
        .on("click", () => onSelect(provider.id));
    }
  }, [matches, onSelect, selected]);

  useEffect(() => {
    const active = matches.find((match) => match.provider.id === selected);
    if (
      active &&
      map.current &&
      !map.current.getBounds().contains([active.provider.lat, active.provider.lng])
    ) {
      map.current.panTo([active.provider.lat, active.provider.lng], {
        animate: false,
      });
    }
  }, [matches, selected]);

  return (
    <div
      className="map-canvas"
      ref={host}
      aria-label="Map of sample NYC therapist matches"
    />
  );
}
