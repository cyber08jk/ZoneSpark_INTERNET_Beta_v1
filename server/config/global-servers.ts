// Global server configuration for worldwide speed testing

export interface ServerConfig {
  location: string;
  country: string;
  countryCode: string;
  timezone: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export const GLOBAL_SERVERS: Record<string, ServerConfig> = {
  'us-east': {
    location: 'New York, NY, USA',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/New_York',
    coordinates: { lat: 40.7128, lng: -74.0060 }
  },
  'us-west': {
    location: 'San Francisco, CA, USA',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/Los_Angeles',
    coordinates: { lat: 37.7749, lng: -122.4194 }
  },
  'eu-west': {
    location: 'London, UK',
    country: 'United Kingdom',
    countryCode: 'GB',
    timezone: 'Europe/London',
    coordinates: { lat: 51.5074, lng: -0.1278 }
  },
  'eu-central': {
    location: 'Frankfurt, Germany',
    country: 'Germany',
    countryCode: 'DE',
    timezone: 'Europe/Berlin',
    coordinates: { lat: 50.1109, lng: 8.6821 }
  },
  'asia-south': {
    location: 'Mumbai, India',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    coordinates: { lat: 19.0760, lng: 72.8777 }
  },
  'asia-southeast': {
    location: 'Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    timezone: 'Asia/Singapore',
    coordinates: { lat: 1.3521, lng: 103.8198 }
  },
  'asia-east': {
    location: 'Tokyo, Japan',
    country: 'Japan',
    countryCode: 'JP',
    timezone: 'Asia/Tokyo',
    coordinates: { lat: 35.6762, lng: 139.6503 }
  },
  'oceania': {
    location: 'Sydney, Australia',
    country: 'Australia',
    countryCode: 'AU',
    timezone: 'Australia/Sydney',
    coordinates: { lat: -33.8688, lng: 151.2093 }
  },
  'south-america': {
    location: 'São Paulo, Brazil',
    country: 'Brazil',
    countryCode: 'BR',
    timezone: 'America/Sao_Paulo',
    coordinates: { lat: -23.5505, lng: -46.6333 }
  },
  'india-south': {
    location: 'Coimbatore, Tamil Nadu, India',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    coordinates: { lat: 11.0168, lng: 76.9558 }
  }
};

// Get immediate server config (synchronous fallback)
export function getServerConfigSync(): ServerConfig {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  
  // Simple timezone-based detection
  if (timezone.includes('Kolkata') || timezone.includes('Calcutta')) {
    return GLOBAL_SERVERS['india-south'];
  } else if (timezone.includes('New_York')) {
    return GLOBAL_SERVERS['us-east'];
  } else if (timezone.includes('Los_Angeles')) {
    return GLOBAL_SERVERS['us-west'];
  } else if (timezone.includes('London')) {
    return GLOBAL_SERVERS['eu-west'];
  } else if (timezone.includes('Berlin')) {
    return GLOBAL_SERVERS['eu-central'];
  } else if (timezone.includes('Singapore')) {
    return GLOBAL_SERVERS['asia-southeast'];
  } else if (timezone.includes('Tokyo')) {
    return GLOBAL_SERVERS['asia-east'];
  } else if (timezone.includes('Sydney')) {
    return GLOBAL_SERVERS['oceania'];
  } else if (timezone.includes('Sao_Paulo')) {
    return GLOBAL_SERVERS['south-america'];
  }
  
  // Default to India South
  return GLOBAL_SERVERS['india-south'];
}

// Auto-detect server location based on system timezone and IP
export async function getServerConfig(): Promise<ServerConfig> {
  try {
    // Auto-detect based on system timezone
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // Map common timezones to server regions
    const timezoneMap: Record<string, string> = {
      'Asia/Kolkata': 'india-south',
      'Asia/Calcutta': 'india-south',
      'Asia/Mumbai': 'asia-south',
      'Asia/Delhi': 'asia-south',
      'Asia/Singapore': 'asia-southeast',
      'Asia/Tokyo': 'asia-east',
      'Europe/London': 'eu-west',
      'Europe/Berlin': 'eu-central',
      'America/New_York': 'us-east',
      'America/Los_Angeles': 'us-west',
      'Australia/Sydney': 'oceania',
      'America/Sao_Paulo': 'south-america'
    };
    
    // Try to get server's own IP location (but don't block on it)
    try {
      // Use a shorter timeout for server detection
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000); // 2 second timeout
      
      const response = await fetch('https://ipapi.co/json/', { 
        signal: controller.signal 
      });
      clearTimeout(timeoutId);
      
      if (!response.ok) throw new Error('IP detection failed');
      const data = await response.json();
      
      if (data.country_code === 'IN') {
        // If server is in India, use India South
        return GLOBAL_SERVERS['india-south'];
      } else if (data.country_code === 'US') {
        return data.longitude < -100 ? GLOBAL_SERVERS['us-west'] : GLOBAL_SERVERS['us-east'];
      } else if (data.country_code === 'GB') {
        return GLOBAL_SERVERS['eu-west'];
      } else if (data.country_code === 'DE') {
        return GLOBAL_SERVERS['eu-central'];
      } else if (data.country_code === 'SG') {
        return GLOBAL_SERVERS['asia-southeast'];
      } else if (data.country_code === 'JP') {
        return GLOBAL_SERVERS['asia-east'];
      } else if (data.country_code === 'AU') {
        return GLOBAL_SERVERS['oceania'];
      } else if (data.country_code === 'BR') {
        return GLOBAL_SERVERS['south-america'];
      }
      
      // Create dynamic server config based on detected location
      return {
        location: `${data.city || 'Unknown'}, ${data.region || ''}, ${data.country_name || 'Unknown'}`,
        country: data.country_name || 'Unknown',
        countryCode: data.country_code || 'XX',
        timezone: timezone,
        coordinates: { lat: data.latitude || 0, lng: data.longitude || 0 }
      };
    } catch (error) {
      console.log('Server IP detection failed, using timezone fallback');
    }
    
    // Fallback to timezone-based detection
    const region = timezoneMap[timezone] || 'india-south';
    return GLOBAL_SERVERS[region];
    
  } catch (error) {
    console.log('Auto-detection failed, using default India South');
    return GLOBAL_SERVERS['india-south'];
  }
}

// Calculate distance between two coordinates (Haversine formula)
export function calculateDistance(
  lat1: number, lng1: number, 
  lat2: number, lng2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Find nearest server to client location
export function findNearestServer(clientLat: number, clientLng: number): ServerConfig {
  let nearestServer = GLOBAL_SERVERS['india-south'];
  let minDistance = Infinity;
  
  for (const server of Object.values(GLOBAL_SERVERS)) {
    const distance = calculateDistance(
      clientLat, clientLng,
      server.coordinates.lat, server.coordinates.lng
    );
    
    if (distance < minDistance) {
      minDistance = distance;
      nearestServer = server;
    }
  }
  
  return nearestServer;
}
