
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import { SarvamAIClient } from 'sarvamai'

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174'
  ],
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type']
}))

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  }
})

const apiKey = process.env.SARVAM_API_KEY

// Backend should run even when the Sarvam API key is unavailable.
let client = null

if (apiKey) {
  client = new SarvamAIClient({
    apiSubscriptionKey: apiKey
  })
  console.log('Sarvam AI transcription is enabled.')
} else {
  console.warn(
    'SARVAM_API_KEY is not configured. Transcription is disabled.'
  )
}

const supportedLanguages = {
  en: 'en-IN',
  mr: 'mr-IN',
  hi: 'hi-IN'
}

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'VoiceKhata backend is running',
    transcriptionAvailable: Boolean(client)
  })
})

app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  try {
    if (!client) {
      return res.status(503).json({
        success: false,
        message: 'Voice transcription is currently unavailable. Sarvam API key is not configured.'
      })
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an audio recording.'
      })
    }

    const selectedLanguage = req.body.language_code || 'mr'
    const sarvamLanguage = supportedLanguages[selectedLanguage]

    if (!sarvamLanguage) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported language selected.'
      })
    }

    const response = await client.speechToText.transcribe({
      file: new File(
        [req.file.buffer],
        req.file.originalname,
        { type: req.file.mimetype }
      ),
      model: 'saaras:v4',
      mode: 'transcribe',
      language_code: sarvamLanguage
    })

    res.json({
      success: true,
      transcript: response.transcript,
      language_code: response.language_code || sarvamLanguage,
      language_probability: response.language_probability
    })

  } catch (error) {
    console.error('Sarvam transcription error:', error.message)

    res.status(500).json({
      success: false,
      message: 'Speech recognition failed. Please try again.'
    })
  }
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`VoiceKhata backend running on port ${PORT}`)
})

