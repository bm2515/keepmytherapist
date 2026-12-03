"use client";

import { useMemo } from "react";
import type { Match } from "../lib/match";
import { locations } from "../lib/model";
import ExplorerMap, {type MapPin} from "./explorer-map";

const city = {lat:40.731,lng:-73.959};

export default function ProviderMap({matches,selected,onSelect,location}:{
  matches:Match[];selected:string;onSelect:(id:string)=>void;location:string;
}) {
  const pins = useMemo<MapPin[]>(() => matches.map(({provider,inNetwork}) => ({provider,state:inNetwork ? "network" : "out"})),[matches]);
  return <ExplorerMap className="map-canvas" center={locations.find((place) => place.name===location) ?? city} radius={5} pins={pins} selected={selected} onSelect={onSelect}/>;
}
