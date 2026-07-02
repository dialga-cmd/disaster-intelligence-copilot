import { useState, useRef, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { Camera, MapPin, X, Loader2, AlertTriangle, CheckCircle, ImageIcon, Send } from 'lucide-react'
import { cn } from '../utils/cn'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { HazardEventService } from '../services/hazardEvents'

const CATEGORIES = [
  { value: 'medical_help', label: 'Medical Help', icon: '🏥' },
  { value: 'water', label: 'Water', icon: '💧' },
  { value: 'food', label: 'Food', icon: '🍞' },
  { value: 'shelter', label: 'Shelter', icon: '🏠' },
  { value: 'search_rescue', label: 'Search & Rescue', icon: '🚁' },
  { value: 'infrastructure_damage', label: 'Infrastructure Damage', icon: '🏗️' },
  { value: 'security', label: 'Security/Safety', icon: '🛡️' },
  { value: 'other', label: 'Other', icon: '📝' },
]

const URGENCY_COLORS = {
  low: 'success',
  medium: 'primary',
  high: 'warning',
  critical: 'danger',
}

const URGENCY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

function MapPicker({ location, onLocationChange }) {
  const map = useMapEvents({
    click(e) {
      onLocationChange({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })

  return null
}

export function ReportIntake() {
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState({
    description: '',
    category: '',
    location: null,
    photo: null,
    photoPreview: null,
  })
  const [aiAnalysis, setAiAnalysis] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState(null)
  const [showMapPicker, setShowMapPicker] = useState(false)
  const fileInputRef = useRef(null)

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file')
        return
      }
      const reader = new FileReader()
      reader.onload = (event) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement('canvas')
          let width = img.width
          let height = img.height
          
          const MAX_DIMENSION = 800
          if (width > height && width > MAX_DIMENSION) {
            height *= MAX_DIMENSION / width
            width = MAX_DIMENSION
          } else if (height > MAX_DIMENSION) {
            width *= MAX_DIMENSION / height
            height = MAX_DIMENSION
          }
          
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)
          
          // Compress to JPEG with 0.7 quality to keep size small
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7)
          
          setFormData(prev => ({
            ...prev,
            photo: null,
            photoPreview: compressedBase64,
          }))
          setError(null)
        }
        img.src = event.target.result
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const payload = {
        description: formData.description,
        category: formData.category,
        lat: formData.location ? formData.location.lat : null,
        lng: formData.location ? formData.location.lng : null,
        photo: formData.photoPreview || null,
      }

      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) throw new Error('Failed to submit report')

      const result = await response.json()
      setAiAnalysis(result.aiAnalysis)
      setSubmitted(true)
      setStep(3)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleAnalyze = async () => {
    if (!formData.description.trim()) {
      setError('Please provide a description')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const response = await fetch('/api/reports/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: formData.description,
          photo: formData.photoPreview,
        }),
      })

      if (!response.ok) throw new Error('Analysis failed')

      const analysis = await response.json()
      setAiAnalysis(analysis)
      setFormData(prev => ({
        ...prev,
        category: analysis.category || prev.category,
      }))
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setStep(1)
    setFormData({
      description: '',
      category: '',
      location: null,
      photo: null,
      photoPreview: null,
    })
    setAiAnalysis(null)
    setSubmitted(false)
    setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  if (submitted && aiAnalysis) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="card p-6 animate-slide-up">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-success-100 mb-4">
              <CheckCircle className="w-8 h-8 text-success-600" />
            </div>
            <h1 className="text-2xl font-bold text-surface-900">Report Submitted Successfully</h1>
            <p className="text-surface-500 mt-1">Thank you for reporting this incident</p>
          </div>

          <div className="space-y-4 mb-6">
            <div className="p-4 rounded-lg bg-surface-50">
              <h3 className="font-medium text-surface-900 mb-2">AI Triage Analysis</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-surface-500">Category</p>
                  <p className="font-medium capitalize">{aiAnalysis.category?.replace(/_/g, ' ') || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-surface-500">Urgency</p>
                  <span className={cn(
                    'badge',
                    `badge-${URGENCY_COLORS[aiAnalysis.urgency] || 'surface'}`
                  )}>
                    {URGENCY_LABELS[aiAnalysis.urgency] || 'Unknown'}
                  </span>
                </div>
              </div>
              {aiAnalysis.justification && (
                <p className="text-sm text-surface-600 mt-3">{aiAnalysis.justification}</p>
              )}
              {aiAnalysis.visionAnalysis && (
                <p className="text-sm text-surface-600 mt-3">
                  <strong>Image Analysis:</strong> {aiAnalysis.visionAnalysis}
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={resetForm}
              className="btn-primary flex-1"
            >
              <Send className="w-4 h-4 mr-2" />
              Submit Another Report
            </button>
            <button
              onClick={() => window.location.href = '/map'}
              className="btn-secondary flex-1"
            >
              <MapPin className="w-4 h-4 mr-2" />
              View on Map
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-gradient-to-r from-primary-900 to-primary-700 -mx-4 -mt-4 p-6 sm:p-8 sm:-mx-8 sm:-mt-8 shadow-md rounded-b-2xl sm:rounded-b-3xl mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
              <AlertTriangle className="w-8 h-8 text-primary-50" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Report an Incident
              </h1>
              <p className="text-primary-100 mt-1 flex items-center gap-2">
                Help emergency responders by sharing what you're seeing on the ground.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6 flex items-center gap-2">
        {[
          { num: 1, label: 'Details' },
          { num: 2, label: 'Location & Photo' },
          { num: 3, label: 'AI Analysis' },
        ].map((s) => (
          <div key={s.num} className="flex items-center gap-2 flex-1">
            <div className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
              step >= s.num ? 'bg-primary-600 text-white' : 'bg-surface-200 text-surface-500'
            )}>
              {s.num}
            </div>
            {s.num < 3 && (
              <div className={cn(
                'h-1 flex-1 max-w-20',
                step > s.num ? 'bg-primary-500' : 'bg-surface-200'
              )} />
            )}
            <span className={cn(
              'text-sm font-medium hidden sm:block',
              step >= s.num ? 'text-primary-600' : 'text-surface-500'
            )}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-danger-50 border border-danger-200 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-danger-600 flex-shrink-0" />
          <span className="text-sm text-danger-700">{error}</span>
        </div>
      )}

      {step === 1 && (
        <form onSubmit={handleAnalyze} className="card p-6 space-y-6 animate-slide-up">
          <div>
            <label htmlFor="description" className="label">
              What's happening? <span className="text-danger-500">*</span>
            </label>
            <textarea
              id="description"
              rows={4}
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Describe the situation you're witnessing (e.g., 'Flash flooding on Main St, water rising rapidly', 'Smoke visible from hillside near residential area', 'Felt strong shaking, cracks in walls')"
              className="input"
              required
            />
            <p className="text-xs text-surface-500 mt-1">Be specific about location, severity, and any immediate dangers</p>
          </div>

          <div>
            <label className="label">Category <span className="text-danger-500">*</span></label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.value}
                  onClick={() => setFormData(prev => ({ ...prev, category: cat.value }))}
                  className={cn(
                    'p-3 rounded-lg border-2 text-center transition-all',
                    formData.category === cat.value
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-surface-200 hover:border-surface-300'
                  )}
                >
                  <span className="text-2xl block mb-1">{cat.icon}</span>
                  <span className="text-xs font-medium">{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={submitting || !formData.description.trim()}
              className="btn-primary flex-1"
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <LoadingSpinner size="sm" />
                  Analyzing...
                </span>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Analyze with AI
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="btn-secondary flex-1"
            >
              Skip to Location
            </button>
          </div>

          {aiAnalysis && (
            <div className="p-4 rounded-lg bg-primary-50 border border-primary-200 animate-fade-in">
              <h4 className="font-medium text-primary-900 mb-2">AI Triage Preview</h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-primary-700">Category</p>
                  <p className="font-medium capitalize">{aiAnalysis.category?.replace(/_/g, ' ')}</p>
                </div>
                <div>
                  <p className="text-primary-700">Urgency</p>
                  <span className={cn(
                    'badge',
                    `badge-${URGENCY_COLORS[aiAnalysis.urgency] || 'surface'}`
                  )}>
                    {URGENCY_LABELS[aiAnalysis.urgency]}
                  </span>
                </div>
              </div>
              {aiAnalysis.justification && (
                <p className="text-sm text-primary-800 mt-2">{aiAnalysis.justification}</p>
              )}
            </div>
          )}
        </form>
      )}

      {step === 2 && (
        <form onSubmit={(e) => { e.preventDefault(); setStep(3); }} className="card p-6 space-y-6 animate-slide-up">
          <div>
            <label className="label">Location <span className="text-danger-500">*</span></label>
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => navigator.geolocation.getCurrentPosition(
                    (pos) => setFormData(prev => ({ ...prev, location: { lat: pos.coords.latitude, lng: pos.coords.longitude } })),
                    () => setError('Unable to get your location. Please use the map.')
                  )}
                  className="btn-secondary flex-1"
                >
                  <MapPin className="w-4 h-4 mr-2" />
                  Use My Location
                </button>
                <button
                  type="button"
                  onClick={() => setShowMapPicker(true)}
                  className="btn-secondary flex-1"
                >
                  <MapPin className="w-4 h-4 mr-2" />
                  Pick on Map
                </button>
              </div>

              {formData.location && (
                <div className="p-3 rounded-lg bg-success-50 border border-success-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-success-800">Location Selected</p>
                    <p className="text-xs text-success-700">
                      {formData.location.lat.toFixed(4)}, {formData.location.lng.toFixed(4)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, location: null }))}
                    className="text-sm text-success-600 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="label">Photo (Optional)</label>
            <div className="space-y-3">
              <label className="relative">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="sr-only"
                  id="photo-upload"
                />
                <div className={cn(
                  'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors',
                  formData.photoPreview
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-surface-300 hover:border-primary-400 hover:bg-surface-50'
                )}>
                  {formData.photoPreview ? (
                    <div className="relative">
                      <img
                        src={formData.photoPreview}
                        alt="Preview"
                        className="max-h-48 mx-auto rounded-lg shadow"
                      />
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, photo: null, photoPreview: null }))}
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow"
                      >
                        <X className="w-4 h-4 text-surface-600" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <ImageIcon className="w-10 h-10 text-surface-400" />
                      <span className="text-surface-600">Click or drag to upload a photo</span>
                      <span className="text-xs text-surface-400">Max 5MB, JPEG/PNG</span>
                    </div>
                  )}
                </div>
              </label>

              {formData.photoPreview && (
                <p className="text-xs text-surface-500">
                  Photo attached. AI will analyze the image for damage severity.
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="btn-ghost flex-1"
            >
              Back
            </button>
            <button
              type="submit"
              className="btn-primary flex-1"
            >
              Continue to AI Analysis
            </button>
          </div>

          {showMapPicker && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-fade-in">
              <div className="bg-white rounded-xl m-4 max-h-[80vh] w-full flex flex-col">
                <div className="p-4 border-b border-surface-200 flex items-center justify-between">
                  <h3 className="font-semibold text-surface-900">Pick Location on Map</h3>
                  <button
                    onClick={() => setShowMapPicker(false)}
                    className="p-2 rounded-lg hover:bg-surface-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 relative" style={{ height: '400px' }}>
                  <MapContainer
                    center={formData.location || [20, 0]}
                    zoom={formData.location ? 13 : 2}
                    className="h-full w-full"
                  >
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    />
                    {formData.location && (
                      <Marker position={[formData.location.lat, formData.location.lng]}>
                        <div className="w-6 h-6 bg-primary-600 rounded-full border-2 border-white transform -translate-x-1/2 -translate-y-1/2" />
                      </Marker>
                    )}
                    <MapPicker
                      location={formData.location}
                      onLocationChange={(loc) => setFormData(prev => ({ ...prev, location: loc }))}
                    />
                  </MapContainer>
                </div>
                <div className="p-4 border-t border-surface-200 flex justify-end gap-2">
                  <button
                    onClick={() => setShowMapPicker(false)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => { setShowMapPicker(false); setStep(3); }}
                    className="btn-primary"
                  >
                    Confirm Location
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      )}

      {step === 3 && !submitted && (
        <div className="card p-6 space-y-6 animate-slide-up">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary-100 mb-4">
              <Loader2 className="w-8 h-8 text-primary-600 animate-spin-slow" />
            </div>
            <h2 className="text-xl font-bold text-surface-900">AI Analysis Complete</h2>
            <p className="text-surface-500 mt-1">Review the triage assessment below</p>
          </div>

          {aiAnalysis && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-surface-50">
                <h3 className="font-medium text-surface-900 mb-3">Triage Results</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-surface-500">Category</p>
                    <p className="font-medium capitalize text-surface-900">{aiAnalysis.category?.replace(/_/g, ' ')}</p>
                  </div>
                  <div>
                    <p className="text-xs text-surface-500">Urgency Level</p>
                    <span className={cn(
                      'badge',
                      `badge-${URGENCY_COLORS[aiAnalysis.urgency] || 'surface'}`
                    )}>
                      {URGENCY_LABELS[aiAnalysis.urgency]}
                    </span>
                  </div>
                </div>
                {aiAnalysis.justification && (
                  <p className="text-sm text-surface-600 mt-3">{aiAnalysis.justification}</p>
                )}
                {aiAnalysis.visionAnalysis && (
                  <div className="mt-3 p-3 rounded-lg bg-primary-50 border border-primary-200">
                    <p className="text-xs text-primary-700 font-medium">Image Analysis</p>
                    <p className="text-sm text-primary-800 mt-1">{aiAnalysis.visionAnalysis}</p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-lg bg-warning-50 border border-warning-200">
                <p className="text-sm text-warning-800">
                  <strong>Important:</strong> This AI assessment is for triage assistance only.
                  Emergency responders will make final determinations. If this is a life-threatening
                  emergency, call emergency services immediately.
                </p>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={() => setStep(2)}
              className="btn-ghost flex-1"
            >
              Back
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="btn-primary flex-1"
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <LoadingSpinner size="sm" />
                  Submitting...
                </span>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Submit Report
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}