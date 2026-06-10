import { Injectable, signal, computed } from '@angular/core';

export interface Flight {
  id: string;
  date: string;
  flightNumber: string;
  airline: string;
  originIata: string;
  originName: string;
  originCity: string;
  originCountry: string;
  originLat: number;
  originLon: number;
  destIata: string;
  destName: string;
  destCity: string;
  destCountry: string;
  destLat: number;
  destLon: number;
  aircraftType: string;
  aircraftReg?: string;
  seatNumber?: string;
  seatClass: 'Economy' | 'Premium Economy' | 'Business' | 'First';
  seatType?: 'Window' | 'Aisle' | 'Middle';
  purpose: 'Leisure' | 'Business' | 'Other';
  durationHours: number;
  durationMinutes: number;
  distanceKm: number;
  rating: number; // 1-5
  notes?: string;
}

@Injectable({
  providedIn: 'root'
})
export class FlightService {
  private readonly STORAGE_KEY = 'flightdeck_flights';
  
  // Angular signals for reactive state management
  private flightsSignal = signal<Flight[]>([]);
  
  // Exposed read-only signal for components to consume
  flights = computed(() => this.flightsSignal());

  constructor() {
    this.loadFromStorage();
  }

  // Load flights from localStorage
  private loadFromStorage() {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Flight[];
        this.flightsSignal.set(this.sortFlightsByDate(parsed));
      } catch (e) {
        console.error('Failed to parse flight data from localStorage', e);
        this.flightsSignal.set([]);
      }
    }
  }

  // Save current flights to localStorage
  private saveToStorage(flights: Flight[]) {
    const sorted = this.sortFlightsByDate(flights);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(sorted));
    this.flightsSignal.set(sorted);
  }

  // Sort helper (newest first)
  private sortFlightsByDate(flights: Flight[]): Flight[] {
    return [...flights].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  // Add a new flight
  addFlight(flight: Omit<Flight, 'id'>) {
    const newFlight: Flight = {
      ...flight,
      id: crypto.randomUUID()
    };
    const current = this.flightsSignal();
    this.saveToStorage([...current, newFlight]);
  }

  // Update an existing flight
  updateFlight(id: string, updated: Partial<Flight>) {
    const current = this.flightsSignal();
    const index = current.findIndex(f => f.id === id);
    if (index !== -1) {
      const updatedFlights = [...current];
      updatedFlights[index] = { ...updatedFlights[index], ...updated as Flight };
      this.saveToStorage(updatedFlights);
    }
  }

  // Delete a flight
  deleteFlight(id: string) {
    const current = this.flightsSignal();
    this.saveToStorage(current.filter(f => f.id !== id));
  }

  // Export database to JSON string
  exportToJson(): string {
    return JSON.stringify(this.flightsSignal(), null, 2);
  }

  // Import database from JSON string
  importFromJson(jsonStr: string): boolean {
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        // Basic validation of keys
        const isValid = parsed.every(f => 
          f.date && f.flightNumber && f.airline && f.originIata && f.destIata
        );
        if (isValid) {
          // Re-generate IDs if missing
          const flightsWithIds = parsed.map(f => ({
            ...f,
            id: f.id || crypto.randomUUID()
          })) as Flight[];
          this.saveToStorage(flightsWithIds);
          return true;
        }
      }
      return false;
    } catch (e) {
      console.error('Import failed', e);
      return false;
    }
  }

  // Calculate Great Circle distance (Haversine Formula) in km
  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  // Load realistic sample data
  loadDemoData() {
    const demoFlights: Flight[] = [
      {
        id: crypto.randomUUID(),
        date: '2026-05-15',
        flightNumber: 'SQ 21',
        airline: 'Singapore Airlines',
        originIata: 'EWR',
        originName: 'Newark Liberty International Airport',
        originCity: 'Newark',
        originCountry: 'United States',
        originLat: 40.6925,
        originLon: -74.1686,
        destIata: 'SIN',
        destName: 'Singapore Changi Airport',
        destCity: 'Singapore',
        destCountry: 'Singapore',
        destLat: 1.3644,
        destLon: 103.9915,
        aircraftType: 'Airbus A350-900ULR',
        aircraftReg: '9V-SGE',
        seatNumber: '11D',
        seatClass: 'Business',
        seatType: 'Aisle',
        purpose: 'Leisure',
        durationHours: 18,
        durationMinutes: 45,
        distanceKm: 15344,
        rating: 5,
        notes: 'The world\'s longest commercial flight! Excellent service, slept for 8 hours. Changi was beautiful.'
      },
      {
        id: crypto.randomUUID(),
        date: '2026-05-28',
        flightNumber: 'QF 1',
        airline: 'Qantas',
        originIata: 'SIN',
        originName: 'Singapore Changi Airport',
        originCity: 'Singapore',
        originCountry: 'Singapore',
        originLat: 1.3644,
        originLon: 103.9915,
        destIata: 'LHR',
        destName: 'Heathrow Airport',
        destCity: 'London',
        destCountry: 'United Kingdom',
        destLat: 51.4700,
        destLon: -0.4543,
        aircraftType: 'Airbus A380-800',
        aircraftReg: 'VH-OQC',
        seatNumber: '42K',
        seatClass: 'Economy',
        seatType: 'Window',
        purpose: 'Leisure',
        durationHours: 13,
        durationMinutes: 30,
        distanceKm: 10866,
        rating: 4,
        notes: 'Spacious A380 upper deck economy seat. Food was decent, crew was very friendly. Landed on time.'
      },
      {
        id: crypto.randomUUID(),
        date: '2026-04-10',
        flightNumber: 'UA 101',
        airline: 'United Airlines',
        originIata: 'JFK',
        originName: 'John F. Kennedy International Airport',
        originCity: 'Newark', // mapping to NY metro
        originCountry: 'United States',
        originLat: 40.6398,
        originLon: -73.7789,
        destIata: 'LAX',
        destName: 'Los Angeles International Airport',
        destCity: 'Los Angeles',
        destCountry: 'United States',
        destLat: 34.0522,
        destLon: -118.4081,
        aircraftType: 'Boeing 787-10 Dreamliner',
        aircraftReg: 'N16008',
        seatNumber: '5A',
        seatClass: 'Business',
        seatType: 'Window',
        purpose: 'Business',
        durationHours: 5,
        durationMinutes: 50,
        distanceKm: 3975,
        rating: 4,
        notes: 'Transcontinental Polaris service. Nice lie-flat bed, good working space for prepping meetings.'
      },
      {
        id: crypto.randomUUID(),
        date: '2026-03-05',
        flightNumber: 'LH 430',
        airline: 'Lufthansa',
        originIata: 'FRA',
        originName: 'Frankfurt Airport',
        originCity: 'Frankfurt',
        originCountry: 'Germany',
        originLat: 50.0379,
        originLon: 8.5622,
        destIata: 'ORD',
        destName: 'O\'Hare International Airport',
        destCity: 'Chicago',
        destCountry: 'United States',
        destLat: 41.9742,
        destLon: -87.9073,
        aircraftType: 'Boeing 747-8i',
        aircraftReg: 'D-ABYA',
        seatNumber: '84A',
        seatClass: 'First',
        seatType: 'Window',
        purpose: 'Leisure',
        durationHours: 9,
        durationMinutes: 15,
        distanceKm: 6980,
        rating: 5,
        notes: 'Flew in the upper deck of the Queen of the Skies! Incredible terminal lounge in FRA, caviar service onboard.'
      },
      {
        id: crypto.randomUUID(),
        date: '2026-02-12',
        flightNumber: 'EK 384',
        airline: 'Emirates',
        originIata: 'DXB',
        originName: 'Dubai International Airport',
        originCity: 'Dubai',
        originCountry: 'United Arab Emirates',
        originLat: 25.2532,
        originLon: 55.3657,
        destIata: 'BKK',
        destName: 'Suvarnabhumi Airport',
        destCity: 'Bangkok',
        destCountry: 'Thailand',
        destLat: 13.6900,
        destLon: 100.7501,
        aircraftType: 'Airbus A380-800',
        aircraftReg: 'A6-EEO',
        seatNumber: '18E',
        seatClass: 'Business',
        seatType: 'Aisle',
        purpose: 'Leisure',
        durationHours: 6,
        durationMinutes: 10,
        distanceKm: 4905,
        rating: 5,
        notes: 'Had a drink at the onboard A380 lounge bar. Smooth flight, fast-track immigration card at BKK was useful.'
      },
      {
        id: crypto.randomUUID(),
        date: '2026-01-20',
        flightNumber: 'CX 100',
        airline: 'Cathay Pacific',
        originIata: 'SYD',
        originName: 'Sydney Airport',
        originCity: 'Sydney',
        originCountry: 'Australia',
        originLat: -33.9461,
        originLon: 151.1772,
        destIata: 'HKG',
        destName: 'Hong Kong International Airport',
        destCity: 'Hong Kong',
        destCountry: 'China',
        destLat: 22.3080,
        destLon: 113.9185,
        aircraftType: 'Boeing 777-300ER',
        aircraftReg: 'B-KPM',
        seatNumber: '32D',
        seatClass: 'Premium Economy',
        seatType: 'Aisle',
        purpose: 'Business',
        durationHours: 9,
        durationMinutes: 5,
        distanceKm: 7394,
        rating: 4,
        notes: 'Premium economy was very comfortable. Good legroom, noise-canceling headphones, smooth flight over the Pacific.'
      },
      {
        id: crypto.randomUUID(),
        date: '2026-06-02',
        flightNumber: 'BA 227',
        airline: 'British Airways',
        originIata: 'LHR',
        originName: 'Heathrow Airport',
        originCity: 'London',
        originCountry: 'United Kingdom',
        originLat: 51.4700,
        originLon: -0.4543,
        destIata: 'ATL',
        destName: 'Hartsfield-Jackson Atlanta International Airport',
        destCity: 'Atlanta',
        destCountry: 'United States',
        destLat: 33.6407,
        destLon: -84.4277,
        aircraftType: 'Boeing 777-200ER',
        aircraftReg: 'G-YMMB',
        seatNumber: '28B',
        seatClass: 'Economy',
        seatType: 'Middle',
        purpose: 'Business',
        durationHours: 9,
        durationMinutes: 20,
        distanceKm: 6768,
        rating: 3,
        notes: 'Full flight, stuck in middle seat. Entertainment screen was old, but crew was pleasant.'
      }
    ];
    this.saveToStorage(demoFlights);
  }

  // Clear all data
  clearAll() {
    this.saveToStorage([]);
  }
}
