import { GoogleGenerativeAI } from '@google/generative-ai'
const genAI = new GoogleGenerativeAI('invalid_key_that_is_long_enough_to_bypass_client_check_1234567890')
async function test() {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
    await model.generateContent("Hello")
  } catch(e) { console.error(e.message) }
}
test()
