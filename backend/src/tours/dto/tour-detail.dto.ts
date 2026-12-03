export class TourDetailDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  completionMessage?: string;
  busInfo?: string;
  city: string;
  durationMinutes: number;
  distanceKm: number;
  difficulty: string;
  languages: string[];
  isProtected: boolean;
  imageUrl: string | null;
  coverTrailerUrl: string | null;
  startingPoint: {
    lat: number;
    lng: number;
  };
  routePolyline: string | null;
  downloadInfo: {
    estimatedSizeMb: number;
    isDownloaded: boolean;
  };
  hasAccess: boolean;
  accessExpiresAt: Date | null; // null = no expiry (free tour or permanent access)
  products: string[]; // store product ids this install can buy to unlock the tour (empty for free tours)
}
