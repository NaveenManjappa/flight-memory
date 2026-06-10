import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlightService, Flight } from '../../services/flight.service';
import { FlightFormComponent } from '../flight-form/flight-form';

@Component({
  selector: 'app-flight-list',
  standalone: true,
  imports: [CommonModule, FormsModule, FlightFormComponent],
  templateUrl: './flight-list.html',
  styleUrl: './flight-list.scss'
})
export class FlightListComponent {
  private flightService = inject(FlightService);
  
  // Expose signal from service
  flights = this.flightService.flights;

  // Search & Filter terms
  searchQuery = signal('');
  filterAirline = signal('');
  filterClass = signal('');
  filterYear = signal('');

  // Drawer States
  isDrawerOpen = signal(false);
  selectedFlightForEdit = signal<Flight | null>(null);

  // List of unique airlines for filter dropdown
  airlines = computed(() => {
    const list = new Set<string>();
    this.flights().forEach(f => list.add(f.airline));
    return Array.from(list).sort();
  });

  // List of unique years for filter dropdown
  years = computed(() => {
    const list = new Set<string>();
    this.flights().forEach(f => {
      const year = new Date(f.date).getFullYear().toString();
      list.add(year);
    });
    return Array.from(list).sort((a, b) => b.localeCompare(a));
  });

  // Dynamically filtered flights
  filteredFlights = computed(() => {
    return this.flights().filter(flight => {
      // 1. Search Query (matches airline, flight number, airport codes, cities, registration, notes)
      const q = this.searchQuery().toLowerCase().trim();
      const matchesSearch = !q || 
        flight.airline.toLowerCase().includes(q) ||
        flight.flightNumber.toLowerCase().includes(q) ||
        flight.originIata.toLowerCase().includes(q) ||
        flight.destIata.toLowerCase().includes(q) ||
        flight.originCity.toLowerCase().includes(q) ||
        flight.destCity.toLowerCase().includes(q) ||
        (flight.aircraftType && flight.aircraftType.toLowerCase().includes(q)) ||
        (flight.aircraftReg && flight.aircraftReg.toLowerCase().includes(q)) ||
        (flight.notes && flight.notes.toLowerCase().includes(q));

      // 2. Airline Filter
      const matchesAirline = !this.filterAirline() || flight.airline === this.filterAirline();

      // 3. Class Filter
      const matchesClass = !this.filterClass() || flight.seatClass === this.filterClass();

      // 4. Year Filter
      const matchesYear = !this.filterYear() || new Date(flight.date).getFullYear().toString() === this.filterYear();

      return matchesSearch && matchesAirline && matchesClass && matchesYear;
    });
  });

  // Open drawer for a new flight log
  openNewFlightDrawer() {
    this.selectedFlightForEdit.set(null);
    this.isDrawerOpen.set(true);
  }

  // Open drawer to edit an existing flight
  openEditFlightDrawer(flight: Flight) {
    this.selectedFlightForEdit.set(flight);
    this.isDrawerOpen.set(true);
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
    this.selectedFlightForEdit.set(null);
  }

  // Deletion logic
  deleteFlight(flight: Flight, event: MouseEvent) {
    event.stopPropagation(); // Avoid triggering row clicks
    if (confirm(`Are you sure you want to delete flight ${flight.airline} ${flight.flightNumber} from ${flight.originIata} to ${flight.destIata}?`)) {
      this.flightService.deleteFlight(flight.id);
    }
  }

  // Export to JSON
  exportJson() {
    const dataStr = this.flightService.exportToJson();
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `flightdeck_backup_${new Date().toISOString().slice(0,10)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  }

  // Export to CSV
  exportCsv() {
    const list = this.flights();
    if (list.length === 0) return;
    
    const headers = [
      'Date', 'FlightNumber', 'Airline', 
      'OriginIata', 'OriginCity', 'OriginCountry', 
      'DestIata', 'DestCity', 'DestCountry', 
      'AircraftType', 'AircraftReg', 'SeatNumber', 
      'SeatClass', 'SeatType', 'Purpose', 
      'DurationMinutes', 'DistanceKm', 'Rating', 'Notes'
    ];

    const rows = list.map(f => [
      f.date,
      `"${f.flightNumber.replace(/"/g, '""')}"`,
      `"${f.airline.replace(/"/g, '""')}"`,
      f.originIata,
      `"${f.originCity.replace(/"/g, '""')}"`,
      `"${f.originCountry.replace(/"/g, '""')}"`,
      f.destIata,
      `"${f.destCity.replace(/"/g, '""')}"`,
      `"${f.destCountry.replace(/"/g, '""')}"`,
      `"${(f.aircraftType || '').replace(/"/g, '""')}"`,
      `"${(f.aircraftReg || '').replace(/"/g, '""')}"`,
      f.seatNumber || '',
      f.seatClass,
      f.seatType || '',
      f.purpose,
      (f.durationHours * 60) + f.durationMinutes,
      f.distanceKm,
      f.rating,
      `"${(f.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [
      headers.join(','), 
      ...rows.map(e => e.join(','))
    ].join('\n');

    const dataUri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent);
    const exportFileDefaultName = `flightdeck_logbook_${new Date().toISOString().slice(0,10)}.csv`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  }

  // Trigger file input click for JSON import
  triggerImport() {
    document.getElementById('importFile')?.click();
  }

  // Handle JSON file import
  onFileImported(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const contents = e.target?.result as string;
      const success = this.flightService.importFromJson(contents);
      if (success) {
        alert('Flight log successfully imported!');
      } else {
        alert('Error: Invalid file format. Make sure it is a valid FlightDeck JSON backup.');
      }
      input.value = ''; // Reset file input
    };
    reader.readAsText(file);
  }
}
