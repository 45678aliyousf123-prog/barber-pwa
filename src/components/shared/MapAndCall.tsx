import React from 'react';
import { ExternalLink, MapPin, Phone } from 'lucide-react';
import type { BarberProfile, LocationKey } from '../../../shared/types';
import { formatPhoneForTel } from '../../lib/format';

export const BranchMapCard: React.FC<{
  barberProfile: BarberProfile;
  selectedLocation: LocationKey;
}> = ({ barberProfile, selectedLocation }) => {
  const loc = barberProfile.locations[selectedLocation];
  const lat = Number(loc.latitude) || (selectedLocation === 'homs' ? 34.7145 : 35.1006);
  const lon = Number(loc.longitude) || (selectedLocation === 'homs' ? 36.7099 : 36.1583);
  const delta = 0.012;
  const osmEmbed = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - delta}%2C${lat - delta}%2C${lon + delta}%2C${lat + delta}&layer=mapnik&marker=${lat}%2C${lon}`;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
  const tel = formatPhoneForTel(barberProfile.publicPhone || '');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 bg-[#141418]">
        <iframe
          title={`خريطة ${loc.label}`}
          src={osmEmbed}
          className="w-full h-64 sm:h-72 border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl surface-card border p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold">
            <MapPin className="h-4 w-4 text-[#c9a24b]" />
            <span>{loc.label}</span>
          </div>
          <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">{loc.address}</p>
          {loc.notes && (
            <p className="text-xs text-[#5c5a55] dark:text-[#8c92a0]">{loc.notes}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {tel && (
            <a
              href={`tel:${tel}`}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#d6b159] to-[#a98330] px-4 py-2 text-sm font-bold text-[#0a0a0c] whitespace-nowrap"
            >
              <Phone className="h-4 w-4" />
              اتصل بالحلاق
            </a>
          )}
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#c9a24b]/40 px-4 py-2 text-sm font-medium text-[#8a6a1e] dark:text-[#e0be6d] hover:bg-[#c9a24b]/10 whitespace-nowrap"
          >
            <ExternalLink className="h-4 w-4" />
            موقع الحلاق
          </a>
        </div>
      </div>
    </div>
  );
};
