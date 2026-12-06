"use client";

import React, { useEffect, useRef, useState } from "react";
import { Hospital } from "@/types";
import { MapPin, Navigation, PhoneCall, Globe, Star, AlertCircle } from "lucide-react";

interface HospitalMapProps {
  hospitals: Hospital[];
  searchCenter?: { lat: number; lng: number } | null;
  selectedHospitalId?: string | null;
  onSelectHospital?: (hospital: Hospital) => void;
}

declare global {
  interface Window {
    google?: any;
  }
}

export default function HospitalMap({
  hospitals,
  searchCenter,
  selectedHospitalId,
  onSelectHospital,
}: HospitalMapProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const mapsJsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_JS_KEY;
  const mappableHospitals = hospitals.filter(
    (h) => typeof h.latitude === "number" && typeof h.longitude === "number"
  );

  useEffect(() => {
    if (!mapsJsKey) {
      setMapError("Interactive map embed awaits NEXT_PUBLIC_GOOGLE_MAPS_JS_KEY. Use the verified map links below to open directions directly in Google Maps.");
      return;
    }

    if (typeof window === "undefined") return;

    if (window.google?.maps) {
      setMapReady(true);
      setMapError(null);
      return;
    }

    const existingScript = document.getElementById("mediwise-google-maps-script");
    if (existingScript) {
      existingScript.addEventListener("load", () => setMapReady(true));
      return;
    }

    const script = document.createElement("script");
    script.id = "mediwise-google-maps-script";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsJsKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      setMapReady(true);
      setMapError(null);
    };
    script.onerror = () => {
      setMapError("Unable to load Google Maps JavaScript API in this browser.");
    };
    document.head.appendChild(script);
  }, [mapsJsKey]);

  useEffect(() => {
    if (!mapReady || !mapRef.current || !window.google?.maps) return;

    const defaultCenter = searchCenter || { lat: 12.9716, lng: 77.5946 };
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
        center: defaultCenter,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
      });
    } else if (searchCenter) {
      mapInstanceRef.current.setCenter(searchCenter);
    }

    // Clear previous markers
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    const bounds = new window.google.maps.LatLngBounds();
    const infoWindow = new window.google.maps.InfoWindow();

    mappableHospitals.forEach((h) => {
      const position = { lat: Number(h.latitude), lng: Number(h.longitude) };
      const marker = new window.google.maps.Marker({
        position,
        map: mapInstanceRef.current,
        title: h.name,
      });

      const priceLabel = h.displayPrice || (h.consultationFee !== null ? `₹${h.consultationFee}` : "Price not available – Contact hospital");
      const ratingLabel = h.rating ? `${h.rating} ★ (${h.reviewCount || 0})` : "Rating unverified";
      const directions = h.directionsUrl || `https://www.google.com/maps/dir/?api=1&destination=${position.lat},${position.lng}`;

      marker.addListener("click", () => {
        const html = `
          <div style="font-family: system-ui, sans-serif; max-width: 240px; padding: 4px;">
            <strong style="font-size: 13px; color: #0f172a;">${h.name}</strong>
            <div style="font-size: 11px; color: #475569; margin-top: 2px;">${h.address || `${h.locality}, ${h.city}`}</div>
            <div style="font-size: 11px; margin-top: 4px;"><strong>Rating:</strong> ${ratingLabel}</div>
            <div style="font-size: 11px; margin-top: 2px;"><strong>Pricing:</strong> ${priceLabel}</div>
            <a href="${directions}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#0d9488;font-weight:700;font-size:11px;text-decoration:none;">Get Directions →</a>
          </div>
        `;
        infoWindow.setContent(html);
        infoWindow.open(mapInstanceRef.current, marker);
        if (onSelectHospital) onSelectHospital(h);
      });

      markersRef.current.push(marker);
      bounds.extend(position);

      if (selectedHospitalId && String(selectedHospitalId) === String(h.id)) {
        mapInstanceRef.current.panTo(position);
        mapInstanceRef.current.setZoom(14);
      }
    });

    if (mappableHospitals.length > 1) {
      mapInstanceRef.current.fitBounds(bounds);
    } else if (mappableHospitals.length === 1) {
      mapInstanceRef.current.setCenter({
        lat: Number(mappableHospitals[0].latitude),
        lng: Number(mappableHospitals[0].longitude),
      });
      mapInstanceRef.current.setZoom(14);
    }
  }, [mapReady, mappableHospitals, searchCenter, selectedHospitalId, onSelectHospital]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center space-x-2">
          <MapPin className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Interactive Hospital Map &amp; Directions
          </h3>
        </div>
        <span className="text-xs text-slate-500 font-medium">
          {mappableHospitals.length} pinned with coordinates • {hospitals.length} matched
        </span>
      </div>

      {mapReady && !mapError && mappableHospitals.length > 0 ? (
        <div ref={mapRef} className="w-full h-80 bg-slate-100" />
      ) : (
        <div className="p-4 space-y-3 bg-slate-50/40">
          {mapError && (
            <div className="flex items-start space-x-2 text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-200">
              <AlertCircle className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <span>
                {mapError} ({mappableHospitals.length} hospital(s) currently include GPS coordinates.)
              </span>
            </div>
          )}

          {/* Clean Direct Map Pins / Quick Directions Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
            {hospitals.slice(0, 9).map((h) => {
              const dirUrl =
                h.directionsUrl ||
                `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  `${h.name}, ${h.locality}, ${h.city}, India`
                )}`;
              return (
                <div
                  key={h.id}
                  onClick={() => onSelectHospital && onSelectHospital(h)}
                  className={`p-3 rounded-xl bg-white border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                    selectedHospitalId === h.id
                      ? "border-teal-500 ring-1 ring-teal-500"
                      : "border-slate-200 hover:border-teal-300"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 line-clamp-1">{h.name}</span>
                      {h.rating ? (
                        <span className="inline-flex items-center text-[11px] font-bold text-amber-600 shrink-0">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400 mr-0.5" />
                          {h.rating}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {h.locality}, {h.city}
                      {h.distanceKm !== null && h.distanceKm !== undefined ? ` • ${h.distanceKm} km` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                    <a
                      href={dirUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center space-x-1 font-bold text-teal-700 hover:underline"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Directions</span>
                    </a>
                    <div className="flex items-center space-x-2">
                      {h.phone && (
                        <a
                          href={`tel:${h.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-slate-600 hover:text-teal-700"
                          title={h.phone}
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {h.website && (
                        <a
                          href={h.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-slate-600 hover:text-teal-700"
                          title="Hospital Website"
                        >
                          <Globe className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
