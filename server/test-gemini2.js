import { GoogleGenerativeAI } from '@google/generative-ai'
import dotenv from 'dotenv'
dotenv.config()
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')
async function test() {
  const models = ['gemini-1.5-flash', 'gemini-1.5-flash-latest', 'gemini-pro', 'gemini-1.0-pro', 'gemini-1.5-pro']
  for (const m of models) {
    try {
      const model = genAI.getGenerativeModel({ model: m })
      const result = await model.generateContent("Hello")
      console.log(m, "SUCCESS")
    } catch(e) { console.error(m, "FAILED:", e.message) }
  }
}
test()
