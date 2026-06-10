import { Component, OnInit, AfterViewInit, OnDestroy, inject, computed, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FlightService, Flight } from '../../services/flight.service';
import * as L from 'leaflet';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  private flightService = inject(FlightService);
  private map: L.Map | null = null;
  private mapRoutesGroup: L.LayerGroup | null = null;
  
  // Signals linked to service
  flights = this.flightService.flights;
  
  // Computed statistics
  totalFlights = computed(() => this.flights().length);
  
  totalDistance = computed(() => {
    return this.flights().reduce((sum, f) => sum + f.distanceKm, 0);
  });
  
  totalDuration = computed(() => {
    let totalMinutes = this.flights().reduce((sum, f) => sum + (f.durationHours * 60) + f.durationMinutes, 0);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return { days, hours: remainingHours, minutes: mins, totalHours: hours };
  });
  
  uniqueAirports = computed(() => {
    const codes = new Set<string>();
    this.flights().forEach(f => {
      codes.add(f.originIata);
      codes.add(f.destIata);
    });
    return codes.size;
  });

  uniqueCountries = computed(() => {
    const countries = new Set<string>();
    this.flights().forEach(f => {
      countries.add(f.originCountry);
      countries.add(f.destCountry);
    });
    return countries.size;
  });

  // Top list computations
  topAirports = computed(() => {
    const counts: Record<string, { city: string; country: string; count: number }> = {};
    this.flights().forEach(f => {
      // Origin
      if (!counts[f.originIata]) {
        counts[f.originIata] = { city: f.originCity, country: f.originCountry, count: 0 };
      }
      counts[f.originIata].count++;
      
      // Destination
      if (!counts[f.destIata]) {
        counts[f.destIata] = { city: f.destCity, country: f.destCountry, count: 0 };
      }
      counts[f.destIata].count++;
    });
    
    return Object.entries(counts)
      .map(([iata, data]) => ({ iata, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  });

  topAirlines = computed(() => {
    const counts: Record<string, number> = {};
    this.flights().forEach(f => {
      counts[f.airline] = (counts[f.airline] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  });

  topAircraft = computed(() => {
    const counts: Record<string, number> = {};
    this.flights().forEach(f => {
      if (f.aircraftType) {
        counts[f.aircraftType] = (counts[f.aircraftType] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  });

  topRoutes = computed(() => {
    const counts: Record<string, { origin: string; dest: string; count: number }> = {};
    this.flights().forEach(f => {
      // Sort alphabetically to group round trips e.g. JFK-LHR and LHR-JFK as the same route
      const key = [f.originIata, f.destIata].sort().join(' ↔ ');
      if (!counts[key]) {
        counts[key] = { origin: f.originIata, dest: f.destIata, count: 0 };
      }
      counts[key].count++;
    });
    return Object.entries(counts)
      .map(([route, data]) => ({ route, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  });

  ngOnInit() {}

  ngAfterViewInit() {
    this.initMap();
    // Watch for flight changes and update the map paths
    // In Angular, we can use the effect() API or simple signal subscription, or just update when flights change
    // We will hook into the Angular component lifecycle and update whenever flights() changes
    // To do this simply, we subscribe to changes by re-running map updates if needed, or by using a simple effect
  }

  ngOnDestroy() {
    if (this.map) {
      this.map.remove();
    }
  }

  private initMap() {
    // Leaflet map container initialization
    this.map = L.map('map', {
      center: [20, 0],
      zoom: 2,
      minZoom: 1.5,
      maxZoom: 12,
      worldCopyJump: true
    });

    // CartoDB Dark Matter tiles
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(this.map);

    this.mapRoutesGroup = L.layerGroup().addTo(this.map);

    // Initial plot
    this.plotFlights();
    
    // Auto-resize map container trigger
    setTimeout(() => {
      if (this.map) {
        this.map.invalidateSize();
      }
    }, 200);
  }

  plotFlights() {
    if (!this.map || !this.mapRoutesGroup) return;

    this.mapRoutesGroup.clearLayers();
    const flightList = this.flights();

    if (flightList.length === 0) return;

    const bounds = L.latLngBounds([]);
    const addedAirports = new Set<string>();

    flightList.forEach(flight => {
      const start: [number, number] = [flight.originLat, flight.originLon];
      const end: [number, number] = [flight.destLat, flight.destLon];

      // Add to map boundary fitting
      bounds.extend(start);
      bounds.extend(end);

      // Plot airports as glowing circles
      this.plotAirport(flight.originIata, flight.originCity, flight.originCountry, start, addedAirports);
      this.plotAirport(flight.destIata, flight.destCity, flight.destCountry, end, addedAirports);

      // Plot curved flight route
      this.plotRoute(start, end, flight);
    });

    // Fit map bounds to show all flights, if we have active flights
    if (flightList.length > 0 && this.map) {
      this.map.fitBounds(bounds.pad(0.15));
    }
  }

  private plotAirport(iata: string, city: string, country: string, coords: [number, number], addedSet: Set<string>) {
    if (addedSet.has(iata) || !this.mapRoutesGroup) return;
    addedSet.add(iata);

    // Sleek cyan pulse marker
    const marker = L.circleMarker(coords, {
      radius: 5,
      color: '#00f0ff',
      fillColor: '#00f0ff',
      fillOpacity: 1,
      weight: 1.5,
      className: 'airport-glow-marker'
    }).addTo(this.mapRoutesGroup);

    marker.bindPopup(`
      <div style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: #fff;">
        <strong style="color: #00f0ff; font-size: 1rem; font-family: 'JetBrains Mono';">${iata}</strong><br>
        <span style="font-weight: 500;">${city}</span>, ${country}
      </div>
    `);
  }

  private plotRoute(start: [number, number], end: [number, number], flight: Flight) {
    if (!this.mapRoutesGroup) return;

    const points: [number, number][] = [];
    const steps = 30;

    const lat1 = start[0];
    const lon1 = start[1];
    const lat2 = end[0];
    const lon2 = end[1];

    // Check if the route crosses the Date Line (180th meridian) and handle mapping wrap-around
    const lonDiff = lon2 - lon1;
    let adjustedLon2 = lon2;
    if (Math.abs(lonDiff) > 180) {
      if (lonDiff > 0) {
        adjustedLon2 = lon2 - 360;
      } else {
        adjustedLon2 = lon2 + 360;
      }
    }

    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      // Interpolated latitude and longitude
      const lat = lat1 + (lat2 - lat1) * f;
      let lon = lon1 + (adjustedLon2 - lon1) * f;

      // Wrap longitude back to -180 to 180 range for drawing
      if (lon > 180) lon -= 360;
      if (lon < -180) lon += 360;

      // Add curve (arc) by adding perpendicular displacement
      const distance = Math.sqrt(Math.pow(lat2 - lat1, 2) + Math.pow(adjustedLon2 - lon1, 2));
      const bend = Math.sin(f * Math.PI) * (distance * 0.12); // Bend ratio

      // Add bend displacement to latitude
      points.push([lat + bend, lon]);
    }

    // Glowing cyan line
    const polyline = L.polyline(points, {
      color: '#00f0ff',
      weight: 2,
      dashArray: '4, 5',
      opacity: 0.75,
      className: 'flight-route-path'
    }).addTo(this.mapRoutesGroup);

    polyline.bindPopup(`
      <div style="font-family: 'Outfit', sans-serif; font-size: 0.85rem; color: #fff;">
        <span style="color: #8e9bb3; font-size: 0.75rem;">${flight.date}</span><br>
        <strong style="color: #00f0ff; font-family: 'JetBrains Mono';">${flight.airline} (${flight.flightNumber})</strong><br>
        <span style="font-weight: 500;">${flight.originIata} &rarr; ${flight.destIata}</span><br>
        <span style="font-size: 0.8rem; color: #8e9bb3;">${flight.distanceKm} km | ${flight.durationHours}h ${flight.durationMinutes}m</span>
      </div>
    `);
  }

  loadDemoData() {
    this.flightService.loadDemoData();
    // Re-plot flights after demo data loads
    setTimeout(() => {
      this.plotFlights();
    }, 100);
  }

  clearAll() {
    if (confirm('Are you sure you want to delete all logged flights? This action cannot be undone.')) {
      this.flightService.clearAll();
      this.plotFlights();
    }
  }
}
