import { GoogleGenerativeAI } from '@google/generative-ai'
import dotenv from 'dotenv'
dotenv.config()
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')
async function test() {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
    const result = await model.generateContent(["Hello", "World"])
    console.log(result.response.text())
  } catch(e) { console.error("TEST FAILED:", e.message) }
}
test()
