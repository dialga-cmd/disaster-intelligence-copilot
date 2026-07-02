import axios from 'axios';
async function test() {
  try {
    const res = await axios.post('http://localhost:3001/api/copilot/chat', {
      message: "What should I do in an earthquake?"
    });
    console.log("SUCCESS:", res.data);
  } catch (err) {
    console.error("FAILED:", err.response ? err.response.data : err.message);
  }
}
test();
