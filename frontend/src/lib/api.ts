export interface HealthcarePlace {
  id: string;
  name: string;
  type: 'doctor' | 'clinic' | 'hospital' | 'diagnostic' | 'pharmacy';
  hospital_type?: string;
  specialty?: string;
  services?: string[];
  qualification?: string;
  hospital_name?: string;
  experience_years?: number;
  consultation_fee?: string;
  rating?: number | null;
  review_count?: number | null;
  photo_url?: string | null;
  address: string;
  locality?: string;
  city?: string;
  state?: string;
  pincode?: string;
  latitude: number;
  longitude: number;
  phone?: string;
  emergency_phone?: string;
  website?: string;
  booking_url?: string;
  opening_hours?: string;
  appointment_status?: string;
  is_open_now?: boolean;
  emergency_verified?: boolean;
  icu_verified?: boolean;
  has_ambulance?: boolean;
  distance_km?: number;
  distance_text?: string;
  verified_timestamp?: string;
}

export interface MapConfig {
  google_maps_configured: boolean;
  default_center: { lat: number; lng: number };
  default_zoom: number;
  attribution_id: string;
  map_id: string;
  client_api_key?: string;
}

export interface DirectionsResult {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  distance_km: number;
  distance_text: string;
  duration_minutes: number;
  duration_text: string;
  travel_mode: string;
  google_maps_url: string;
  polyline?: string;
  attribution: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  urgency_level?: string;
  badge_text?: string;
  color_code?: string;
  is_emergency?: boolean;
  places?: HealthcarePlace[];
  sources?: Array<{
    title: string;
    organization: string;
    url: string;
    year?: string;
    excerpt?: string;
  }>;
  follow_ups?: string[];
  explainability?: {
    symptoms_identified: string[];
    retrieved_evidence: string;
    uncertainty_level: string;
    triage_justification: string;
  };
}

export interface PatientProfileData {
  name: string;
  age: number | null;
  biological_sex: string;
  allergies: string[];
  medications: string[];
  chronic_conditions: string[];
  emergency_contact: string | null;
  consent_given: boolean;
  memory_enabled: boolean;
}

const RAW_API_BASE = (import.meta as any).env?.VITE_API_BASE_URL?.trim();
const API_BASE = RAW_API_BASE ? RAW_API_BASE.replace(/\/+$/, '') : '/api';

async function safeJson<T = any>(res: Response, fallbackError = 'Request failed'): Promise<T> {
  const text = await res.text();
  if (!text || !text.trim()) {
    if (!res.ok) {
      throw new Error(`${fallbackError} (HTTP ${res.status})`);
    }
    return {} as T;
  }

  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      res.ok
        ? 'Received an invalid JSON response from the server.'
        : `Server error (HTTP ${res.status}): The backend service returned an unexpected response.`
    );
  }

  if (!res.ok) {
    throw new Error(parsed?.detail || parsed?.message || `${fallbackError} (HTTP ${res.status})`);
  }
  return parsed as T;
}

export const api = {
  async sendChatMessage(
    message: string,
    history: ChatMessage[],
    patientContext: Partial<PatientProfileData>,
    language: string,
    coords?: { lat: number; lng: number }
  ) {
    const res = await fetch(`${API_BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        conversation_history: history.map(h => ({ role: h.role, content: h.content })),
        patient_context: patientContext,
        language,
        lat: coords?.lat,
        lng: coords?.lng
      })
    });
    if (!res.ok) throw new Error(`Chat API error: ${res.statusText}`);
    return await safeJson(res);
  },

  /**
   * Real-time streaming chat via Server-Sent Events.
   */
  async streamChatMessage(
    message: string,
    history: ChatMessage[],
    patientContext: Partial<PatientProfileData>,
    language: string,
    callbacks: {
      onMeta?: (meta: { urgency_level: string; badge_text: string; color_code: string; is_emergency: boolean; places?: HealthcarePlace[] }) => void;
      onChunk: (text: string) => void;
      onDone: (data: { sources: any[]; places?: HealthcarePlace[]; follow_ups: string[]; explainability: any }) => void;
      onError?: (err: string) => void;
    },
    signal?: AbortSignal,
    coords?: { lat: number; lng: number }
  ): Promise<void> {
    const res = await fetch(`${API_BASE}/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        conversation_history: history.map(h => ({ role: h.role, content: h.content })),
        patient_context: patientContext,
        language,
        lat: coords?.lat,
        lng: coords?.lng
      }),
      signal
    });

    if (!res.ok || !res.body) {
      throw new Error(`Stream error: ${res.statusText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const payload = line.slice(6).trim();
          if (!payload) continue;
          try {
            const event = JSON.parse(payload);
            if (event.type === 'meta') callbacks.onMeta?.(event);
            else if (event.type === 'chunk') callbacks.onChunk(event.text);
            else if (event.type === 'done') callbacks.onDone({
              sources: event.sources || [],
              places: event.places || [],
              follow_ups: event.follow_ups || [],
              explainability: event.explainability
            });
            else if (event.type === 'error') callbacks.onError?.(event.message);
          } catch (_) {}
        }
      }
    }
  },

  // ── Mobile voice transcription API ──────────────────────────────────────
  async transcribeVoice(
    audio: Blob,
    language: string,
    mimeType?: string
  ): Promise<{ transcript: string; error?: string | null }> {
    const form = new FormData();
    const normalizedMime = (mimeType || audio.type || 'audio/webm').split(';')[0].toLowerCase();
    const extension = normalizedMime.includes('mp4') || normalizedMime.includes('m4a') ? 'mp4'
      : normalizedMime.includes('ogg') ? 'ogg'
      : normalizedMime.includes('wav') ? 'wav'
      : normalizedMime.includes('aac') ? 'aac'
      : 'webm';

    form.append('file', audio, `audio.${extension}`);
    form.append('language', language);

    const res = await fetch(`${API_BASE}/voice/transcribe`, {
      method: 'POST',
      body: form
    });
    return await safeJson<{ transcript: string; error?: string | null }>(
      res,
      'Voice transcription failed'
    );
  },

  // ── Mobile voice synthesis API ──────────────────────────────────────────
  async synthesizeVoice(text: string, language: string, gender: 'male' | 'female'): Promise<Blob> {
    const res = await fetch(`${API_BASE}/voice/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language, gender })
    });

    if (!res.ok) {
      let message = `Mobile voice synthesis failed (HTTP ${res.status}).`;
      try {
        const payload = await res.json();
        message = payload?.detail || message;
      } catch (_) {}
      throw new Error(message);
    }

    const audio = await res.blob();
    if (!audio.size) {
      throw new Error('The mobile voice service returned empty audio.');
    }
    return audio;
  },

  // ── Healthcare Search & Maps API ─────────────────────────────────────────
  async searchHealthcarePlaces(params: {
    q?: string;
    type?: string;
    specialty?: string;
    lat?: number;
    lng?: number;
    radius_km?: number;
    open_now?: boolean;
    emergency_only?: boolean;
    min_rating?: number;
    gov_private?: string;
    sort_by?: string;
    limit?: number;
    offset?: number;
  }) {
    const query = new URLSearchParams();
    if (params.q) query.append('q', params.q);
    if (params.type) query.append('type', params.type);
    if (params.specialty) query.append('specialty', params.specialty);
    if (params.lat !== undefined) query.append('lat', params.lat.toString());
    if (params.lng !== undefined) query.append('lng', params.lng.toString());
    if (params.radius_km !== undefined) query.append('radius_km', params.radius_km.toString());
    if (params.open_now) query.append('open_now', 'true');
    if (params.emergency_only) query.append('emergency_only', 'true');
    if (params.min_rating) query.append('min_rating', params.min_rating.toString());
    if (params.gov_private) query.append('gov_private', params.gov_private);
    if (params.sort_by) query.append('sort_by', params.sort_by);
    if (params.limit) query.append('limit', params.limit.toString());
    if (params.offset) query.append('offset', params.offset.toString());

    const res = await fetch(`${API_BASE}/locations/search?${query.toString()}`);
    if (!res.ok) throw new Error(`Location search error: ${res.statusText}`);
    return await safeJson(res);
  },

  async getPlaceDetails(placeId: string): Promise<HealthcarePlace> {
    const res = await fetch(`${API_BASE}/locations/details/${encodeURIComponent(placeId)}`);
    if (!res.ok) throw new Error(`Place details error: ${res.statusText}`);
    return await safeJson(res);
  },

  async getDirections(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
    mode: string = 'DRIVE'
  ): Promise<DirectionsResult> {
    const query = new URLSearchParams({
      origin_lat: originLat.toString(),
      origin_lng: originLng.toString(),
      dest_lat: destLat.toString(),
      dest_lng: destLng.toString(),
      mode
    });
    const res = await fetch(`${API_BASE}/locations/directions?${query.toString()}`);
    if (!res.ok) throw new Error(`Directions error: ${res.statusText}`);
    return await safeJson(res);
  },

  async geocodeLocation(query: string) {
    const res = await fetch(`${API_BASE}/locations/geocode?query=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error(`Geocoding error: ${res.statusText}`);
    return await safeJson(res);
  },

  async getMapConfig(): Promise<MapConfig> {
    const res = await fetch(`${API_BASE}/locations/config`);
    if (!res.ok) throw new Error(`Map config error: ${res.statusText}`);
    return await safeJson(res);
  },

  async submitFeedback(messageId: string, helpful: boolean, comment?: string) {
    const res = await fetch(`${API_BASE}/chat/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message_id: messageId, helpful, comment })
    });
    return await safeJson(res);
  },

  async evaluateTriage(data: {
    primary_symptom: string;
    duration_days?: number;
    severity: number;
    red_flag_symptoms?: string[];
    associated_symptoms?: string[];
    follow_up_answers?: Record<string, string>;
    patient_context?: Partial<PatientProfileData>;
    language?: string;
  }) {
    const res = await fetch(`${API_BASE}/triage/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`Triage evaluation error: ${res.statusText}`);
    return await safeJson(res);
  },

  async searchMedications(query: string) {
    const res = await fetch(`${API_BASE}/medications/search?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error(`Medication search error: ${res.statusText}`);
    return await safeJson(res);
  },

  async listAllMedications() {
    const res = await fetch(`${API_BASE}/medications/all`);
    if (!res.ok) throw new Error(`Failed to load medications: ${res.statusText}`);
    return await safeJson(res);
  },

  async checkInteractions(medications: string[]) {
    const res = await fetch(`${API_BASE}/medications/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(medications)
    });
    if (!res.ok) throw new Error(`Interaction check error: ${res.statusText}`);
    return await safeJson(res);
  },

  async analyzeMultipleMedicines(medicines: string[]) {
    const res = await fetch(`${API_BASE}/medications/analyze-multiple`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medicines })
    });
    if (!res.ok) throw new Error(`Multi-medicine analysis error: ${res.statusText}`);
    return await safeJson(res);
  },

  async askMedicationQuestion(medicineQuery: string, question: string, country: string = 'IN') {
    const res = await fetch(`${API_BASE}/medications/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medicine_query: medicineQuery, question, country })
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || `Medication Q&A error: ${res.statusText}`);
    return body;
  },

  async recognizeMedicineImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API_BASE}/medications/recognize-image`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body: form
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || `Medicine image recognition error: ${res.statusText}`);
    return body;
  },

  async analyzeReportText(text: string) {
    const res = await fetch(`${API_BASE}/reports/analyze-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ text })
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || `Report analysis error: ${res.statusText}`);
    return body;
  },

  async uploadReportFile(file: File) {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API_BASE}/reports/upload`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body: form
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || `Report upload error: ${res.statusText}`);
    return body;
  },

  async downloadReportPdf(analysis: any): Promise<Blob> {
    const res = await fetch(`${API_BASE}/reports/export-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(analysis)
    });
    if (!res.ok) throw new Error('Failed to generate PDF report');
    return await res.blob();
  },

  async getSampleReport() {
    const res = await fetch(`${API_BASE}/reports/samples`);
    if (!res.ok) throw new Error(`Failed to fetch sample report`);
    return await safeJson(res);
  },

  async generateDoctorSummary(
    messages: ChatMessage[],
    patientContext: Partial<PatientProfileData>,
    triageInfo?: any,
    extras?: {
      chief_complaint?: string;
      duration_days?: number;
      severity?: number;
      report_findings?: string;
      doctor_info?: Record<string, any>;
    }
  ) {
    const res = await fetch(`${API_BASE}/summary/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        patient_context: patientContext,
        triage_info: triageInfo,
        ...(extras || {})
      })
    });
    if (!res.ok) throw new Error(`Doctor summary generation error: ${res.statusText}`);
    return await safeJson(res);
  },

  async createDoctorHandoff(payload: {
    patient_context?: Partial<PatientProfileData>;
    chief_complaint: string;
    duration_days?: number;
    severity?: number;
    report_findings?: string;
    doctor_name: string;
    specialty: string;
    facility_name: string;
    reason?: string;
    consent_confirmed: boolean;
  }) {
    const res = await fetch(`${API_BASE}/summary/handoff`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Failed to create handoff');
    return body;
  },

  async getDoctorHandoffs() {
    const res = await fetch(`${API_BASE}/summary/handoffs`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Failed to load handoffs');
    return body;
  },

  async getAnalytics(params?: { period?: string; start_date?: string; end_date?: string; feature?: string }) {
    const q = new URLSearchParams();
    if (params?.period) q.set('period', params.period);
    if (params?.start_date) q.set('start_date', params.start_date);
    if (params?.end_date) q.set('end_date', params.end_date);
    if (params?.feature) q.set('feature', params.feature);
    const qs = q.toString() ? `?${q.toString()}` : '';
    const res = await fetch(`${API_BASE}/analytics/metrics${qs}`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || `Analytics error: ${res.statusText}`);
    return body;
  },

  async getAuditLogs(limit: number = 50) {
    const res = await fetch(`${API_BASE}/analytics/audit-logs?limit=${limit}`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || `Audit logs error: ${res.statusText}`);
    return body;
  },

  async getAdminUsers(limit: number = 50) {
    const res = await fetch(`${API_BASE}/analytics/users?limit=${limit}`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || `Admin users error: ${res.statusText}`);
    return body;
  },

  async getAdminSetupStatus(): Promise<{ admin_exists: boolean; requires_setup_token: boolean }> {
    const res = await fetch(`${API_BASE}/auth/admin/setup-status`);
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Failed to check admin setup status');
    return body;
  },

  async registerInitialAdmin(data: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
    setup_token?: string;
  }) {
    const res = await fetch(`${API_BASE}/auth/admin/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Failed to create administrator account');
    return body;
  },

  async exportAnalytics(format: 'csv' | 'pdf', params?: { period?: string; start_date?: string; end_date?: string; feature?: string }): Promise<Blob> {
    const q = new URLSearchParams({ format });
    if (params?.period) q.set('period', params.period);
    if (params?.start_date) q.set('start_date', params.start_date);
    if (params?.end_date) q.set('end_date', params.end_date);
    if (params?.feature) q.set('feature', params.feature);
    const res = await fetch(`${API_BASE}/analytics/export?${q.toString()}`, {
      headers: { ...getAuthHeaders() }
    });
    if (!res.ok) throw new Error('Failed to export analytics');
    return await res.blob();
  },

  async getPatientProfile(): Promise<PatientProfileData> {
    const res = await fetch(`${API_BASE}/patient/profile`, {
      headers: { ...getAuthHeaders() }
    });
    if (!res.ok) throw new Error(`Profile error: ${res.statusText}`);
    return await safeJson(res);
  },

  async updatePatientProfile(profile: PatientProfileData) {
    const res = await fetch(`${API_BASE}/patient/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(profile)
    });
    if (!res.ok) throw new Error(`Update profile error: ${res.statusText}`);
    return await safeJson(res);
  },

  async wipeMemory() {
    const res = await fetch(`${API_BASE}/patient/memory`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return await safeJson(res);
  },

  // ── Authentication & User Account ───────────────────────────────────────
  async registerUser(data: {
    full_name: string;
    email: string;
    mobile_number?: string;
    password: string;
    confirm_password: string;
    date_of_birth?: string;
    gender?: string;
    terms_accepted: boolean;
  }) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Registration failed');
    return body;
  },

  async loginUser(data: { email: string; password: string; remember_me: boolean }) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Login failed');
    return body;
  },

  async logoutUser() {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    }).catch(() => {});
  },

  async getCurrentUser(): Promise<{ user: AuthUser }> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Session expired');
    return body;
  },

  async updateAccountProfile(data: {
    full_name: string;
    mobile_number?: string;
    date_of_birth?: string;
    gender?: string;
  }) {
    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Profile update failed');
    return body;
  },

  async uploadAvatar(file: File) {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API_BASE}/auth/avatar`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body: form
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Avatar upload failed');
    return body;
  },

  async removeAvatar() {
    const res = await fetch(`${API_BASE}/auth/avatar`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Failed to remove avatar');
    return body;
  },

  async changePassword(data: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }) {
    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Password change failed');
    return body;
  },

  async forgotPassword(email: string) {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Request failed');
    return body;
  },

  async resetPassword(data: {
    email: string;
    code: string;
    new_password: string;
    confirm_password: string;
  }) {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Password reset failed');
    return body;
  },

  async getTriageHistory(): Promise<{ user_id: number; history: TriageHistoryItem[] }> {
    const res = await fetch(`${API_BASE}/auth/triage-history`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Could not load triage history');
    return body;
  },

  async getReportHistory(): Promise<{ user_id: number; history: ReportHistoryItem[] }> {
    const res = await fetch(`${API_BASE}/auth/report-history`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Could not load report history');
    return body;
  },

  async getSavedPlaces(): Promise<{ user_id: number; places: HealthcarePlace[] }> {
    const res = await fetch(`${API_BASE}/auth/saved-places`, {
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Could not load saved places');
    return body;
  },

  async savePlace(place: HealthcarePlace) {
    const res = await fetch(`${API_BASE}/auth/saved-places`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(place)
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Could not save facility');
    return body;
  },

  async removeSavedPlace(placeId: string) {
    const res = await fetch(`${API_BASE}/auth/saved-places/${encodeURIComponent(placeId)}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Could not remove saved facility');
    return body;
  },

  async getGoogleOAuthConfig(): Promise<{ enabled: boolean; client_id: string | null }> {
    const res = await fetch(`${API_BASE}/auth/google/config`);
    return await safeJson(res);
  },

  async googleSignIn(idToken: string, rememberMe: boolean = true) {
    const res = await fetch(`${API_BASE}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_token: idToken, remember_me: rememberMe })
    });
    const body = await safeJson(res);
    if (!res.ok) throw new Error(body.detail || 'Google Sign-In failed');
    return body;
  }
};

export interface ReportHistoryItem {
  id: number;
  filename: string;
  report_type: string;
  test_count: number;
  abnormal_count: number;
  summary: string;
  created_at: string;
}

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role?: string;
  mobile_number: string;
  date_of_birth: string;
  gender: string;
  avatar_url: string;
  created_at: string;
  updated_at: string;
}

export interface TriageHistoryItem {
  id: number;
  primary_symptom: string;
  triage_category: string;
  urgency_level: string;
  severity: number;
  duration_days: number;
  created_at: string;
}

const TOKEN_KEY = 'medagent_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string, rememberMe: boolean) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export function getAuthHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
