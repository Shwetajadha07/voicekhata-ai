// Standalone Sarvam AI Speech-to-Text test (Saaras v4, automatic language detection).
// Runs in Node only. It is NOT part of the Vite bundle, so the API key never reaches the browser.
//
// Get your Sarvam AI API subscription key here: https://dashboard.sarvam.ai/admin
//
// Usage:
//   npm run stt:test                       (uses samples/test.wav)
//   npm run stt:test -- path/to/audio.wav
import fs from 'node:fs'
import path from 'node:path'
import { SarvamAIClient } from 'sarvamai'

const apiKey = process.env.SARVAM_API_KEY

if (!apiKey) {
  console.error('SARVAM_API_KEY is missing. Copy .env.example to .env and add your key.')
  process.exit(1)
}

const audioPath = process.argv[2] || 'samples/test.wav'

if (!fs.existsSync(audioPath)) {
  console.error(`Audio file not found: ${audioPath}`)
  console.error('Record a short clip (under 30 seconds) and save it there, or pass a path.')
  process.exit(1)
}

const client = new SarvamAIClient({ apiSubscriptionKey: apiKey })

try {
  console.log(`Transcribing ${path.basename(audioPath)} with saaras:v4 ...`)

  const response = await client.speechToText.transcribe({
    file: fs.createReadStream(audioPath),
    model: 'saaras:v4',
    mode: 'transcribe',
    language_code: 'unknown', // automatic language detection
  })

  console.log('Transcript         :', response.transcript)
  console.log('Detected language  :', response.language_code)
  console.log('Language confidence:', response.language_probability)
  console.log('Request id         :', response.request_id)
} catch (error) {
  console.error('Sarvam STT request failed.')
  console.error('Status :', error.statusCode ?? 'n/a')
  console.error('Message:', error.message)
  if (error.body) console.error('Body   :', JSON.stringify(error.body))
  process.exit(1)
}
