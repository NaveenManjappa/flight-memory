import { Component, Input, Output, EventEmitter, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlightService, Flight } from '../../services/flight.service';
import { AIRPORT_DB } from '../../data/airports';

@Component({
  selector: 'app-flight-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './flight-form.html',
  styleUrl: './flight-form.scss'
})
export class FlightFormComponent implements OnInit {
  private flightService = inject(FlightService);

  @Input() flight: Flight | null = null;
  @Output() close = new EventEmitter<void>();

  // Form Fields
  date = '';
  flightNumber = '';
  airline = '';
  
  originIata = '';
  originName = '';
  originCity = '';
  originCountry = '';
  originLat = 0;
  originLon = 0;

  destIata = '';
  destName = '';
  destCity = '';
  destCountry = '';
  destLat = 0;
  destLon = 0;

  aircraftType = '';
  aircraftReg = '';
  seatNumber = '';
  seatClass: 'Economy' | 'Premium Economy' | 'Business' | 'First' = 'Economy';
  seatType: 'Window' | 'Aisle' | 'Middle' = 'Window';
  purpose: 'Leisure' | 'Business' | 'Other' = 'Leisure';
  
  durationHours = 0;
  durationMinutes = 0;
  distanceKm = 0;
  rating = 5;
  notes = '';

  ngOnInit() {
    if (this.flight) {
      // Populate form for editing
      this.date = this.flight.date;
      this.flightNumber = this.flight.flightNumber;
      this.airline = this.flight.airline;
      
      this.originIata = this.flight.originIata;
      this.originName = this.flight.originName;
      this.originCity = this.flight.originCity;
      this.originCountry = this.flight.originCountry;
      this.originLat = this.flight.originLat;
      this.originLon = this.flight.originLon;

      this.destIata = this.flight.destIata;
      this.destName = this.flight.destName;
      this.destCity = this.flight.destCity;
      this.destCountry = this.flight.destCountry;
      this.destLat = this.flight.destLat;
      this.destLon = this.flight.destLon;

      this.aircraftType = this.flight.aircraftType;
      this.aircraftReg = this.flight.aircraftReg || '';
      this.seatNumber = this.flight.seatNumber || '';
      this.seatClass = this.flight.seatClass;
      this.seatType = this.flight.seatType || 'Window';
      this.purpose = this.flight.purpose;
      
      this.durationHours = this.flight.durationHours;
      this.durationMinutes = this.flight.durationMinutes;
      this.distanceKm = this.flight.distanceKm;
      this.rating = this.flight.rating;
      this.notes = this.flight.notes || '';
    } else {
      // Default date to today
      this.date = new Date().toISOString().slice(0, 10);
    }
  }

  // Auto-resolve origin airport details
  onOriginIataChange() {
    const code = this.originIata.toUpperCase().trim();
    if (code.length === 3 && AIRPORT_DB[code]) {
      const ap = AIRPORT_DB[code];
      this.originName = ap.name;
      this.originCity = ap.city;
      this.originCountry = ap.country;
      this.originLat = ap.lat;
      this.originLon = ap.lon;
      
      this.recalculateDistance();
    }
  }

  // Auto-resolve destination airport details
  onDestIataChange() {
    const code = this.destIata.toUpperCase().trim();
    if (code.length === 3 && AIRPORT_DB[code]) {
      const ap = AIRPORT_DB[code];
      this.destName = ap.name;
      this.destCity = ap.city;
      this.destCountry = ap.country;
      this.destLat = ap.lat;
      this.destLon = ap.lon;

      this.recalculateDistance();
    }
  }

  // Trigger distance update if both coordinates are resolved
  recalculateDistance() {
    if (this.originLat && this.originLon && this.destLat && this.destLon) {
      this.distanceKm = this.flightService.calculateDistance(
        this.originLat, this.originLon,
        this.destLat, this.destLon
      );
      
      // Auto-estimate flight duration if it is 0
      // Cruise speeds for commercial jetliner averages ~850 km/h
      // We add 30 mins for takeoff/landing buffers
      if (this.durationHours === 0 && this.durationMinutes === 0) {
        const estHours = this.distanceKm / 850;
        const totalMinutes = Math.round(estHours * 60) + 30;
        this.durationHours = Math.floor(totalMinutes / 60);
        this.durationMinutes = totalMinutes % 60;
      }
    }
  }

  onSubmit() {
    // Validations
    if (!this.date || !this.flightNumber || !this.airline || !this.originIata || !this.destIata) {
      alert('Please fill out all required fields marked with an asterisk (*).');
      return;
    }

    const flightData: Omit<Flight, 'id'> = {
      date: this.date,
      flightNumber: this.flightNumber.toUpperCase(),
      airline: this.airline,
      originIata: this.originIata.toUpperCase(),
      originName: this.originName || `${this.originIata.toUpperCase()} Airport`,
      originCity: this.originCity || 'Unknown City',
      originCountry: this.originCountry || 'Unknown Country',
      originLat: this.originLat || 0,
      originLon: this.originLon || 0,
      destIata: this.destIata.toUpperCase(),
      destName: this.destName || `${this.destIata.toUpperCase()} Airport`,
      destCity: this.destCity || 'Unknown City',
      destCountry: this.destCountry || 'Unknown Country',
      destLat: this.destLat || 0,
      destLon: this.destLon || 0,
      aircraftType: this.aircraftType || 'Boeing 737',
      aircraftReg: this.aircraftReg ? this.aircraftReg.toUpperCase() : undefined,
      seatNumber: this.seatNumber ? this.seatNumber.toUpperCase() : undefined,
      seatClass: this.seatClass,
      seatType: this.seatType,
      purpose: this.purpose,
      durationHours: this.durationHours || 0,
      durationMinutes: this.durationMinutes || 0,
      distanceKm: this.distanceKm || 0,
      rating: this.rating,
      notes: this.notes
    };

    if (this.flight) {
      // Edit mode
      this.flightService.updateFlight(this.flight.id, flightData);
    } else {
      // Add mode
      this.flightService.addFlight(flightData);
    }

    this.close.emit();
  }

  onCancel() {
    this.close.emit();
  }
}
